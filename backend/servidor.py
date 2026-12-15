"""Servidor local: sirve la aplicación y expone una API mínima sobre SQLite.

Uso:  python backend/servidor.py      (después abre http://localhost:8000)
      python backend/servidor.py --restablecer-clave   (borra la contraseña del área de la ONG)
Solo escucha en 127.0.0.1 (este equipo). Sin dependencias externas.

API
  Pública:        GET /api/publico · POST /api/donar · GET/POST/DELETE /api/sesion · POST /api/sesion/crear
  Con sesión:     GET /api/estado · POST /api/operaciones
"""
import json
import mimetypes
import os
import sqlite3
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

import db
import sesion

RAIZ = Path(__file__).resolve().parent.parent
CARPETAS_PUBLICAS = ("src", "images")
FICHEROS_PUBLICOS = ("data/datos-demo.js",)  # la base de datos NUNCA se sirve
MAX_BODY = 5 * 1024 * 1024
PUERTO = int(os.environ.get("PORT", "8000"))
# Solo se atiende a estos nombres de host: evita el "DNS rebinding" (una web externa que apunta su dominio a
# 127.0.0.1 para leer o modificar los datos de este equipo).
HOSTS_PERMITIDOS = ("localhost:%d" % PUERTO, "127.0.0.1:%d" % PUERTO)

CABECERAS_SEGURIDAD = {
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; "
                               "form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
}


class ServidorLocal(ThreadingHTTPServer):
    # En Windows SO_REUSEADDR permite que dos servidores compartan el puerto sin avisar
    # (el segundo "arranca" pero las peticiones se reparten con el primero). Mejor que falle.
    allow_reuse_address = os.name != "nt"


class ErrorHttp(Exception):
    def __init__(self, codigo, mensaje, **extra):
        super().__init__(mensaje)
        self.codigo, self.mensaje, self.extra = codigo, mensaje, extra


class Manejador(BaseHTTPRequestHandler):
    server_version = "Donaciones/2.0"

    # ---------- utilidades de respuesta ----------
    def _enviar(self, codigo, cuerpo, tipo, cabeceras=()):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(cuerpo)))
        for nombre, valor in tuple(CABECERAS_SEGURIDAD.items()) + tuple(cabeceras):
            self.send_header(nombre, valor)
        self.end_headers()
        self.wfile.write(cuerpo)

    def _json(self, codigo, datos, cabeceras=()):
        self._enviar(codigo, json.dumps(datos, ensure_ascii=False).encode("utf-8"),
                     "application/json; charset=utf-8", cabeceras)

    # ---------- comprobaciones ----------
    def _comprobar_host(self):
        if self.headers.get("Host") not in HOSTS_PERMITIDOS:
            raise ErrorHttp(403, "Host no permitido")

    def _comprobar_escritura(self):
        """Protección frente a peticiones de otros sitios web hacia localhost."""
        origen = self.headers.get("Origin")
        if origen and urlparse(origen).netloc != self.headers.get("Host"):
            raise ErrorHttp(403, "Origen no permitido")

    def _cuerpo_json(self):
        if not (self.headers.get("Content-Type") or "").startswith("application/json"):
            raise ErrorHttp(415, "Se esperaba application/json")
        try:
            longitud = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise ErrorHttp(400, "Longitud no válida") from None
        if longitud <= 0 or longitud > MAX_BODY:
            raise ErrorHttp(413, "Tamaño no válido")
        try:
            return json.loads(self.rfile.read(longitud).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            raise ErrorHttp(400, "JSON no válido") from None

    def _autenticado(self):
        return sesion.sesion_valida(sesion.token_de_cabecera(self.headers.get("Cookie")))

    def _exigir_sesion(self):
        if not self._autenticado():
            raise ErrorHttp(401, "Hace falta iniciar sesión")

    def _despachar(self, rutas):
        try:
            self._comprobar_host()
            ruta = urlparse(self.path).path
            if self.command != "GET":
                self._comprobar_escritura()
            accion = rutas.get(ruta)
            if accion is None:
                if self.command == "GET":
                    return self._estatico(ruta)
                raise ErrorHttp(404, "No encontrado")
            conn = db.conectar()
            try:
                accion(conn)
            finally:
                conn.close()
        except ErrorHttp as error:
            self._json(error.codigo, dict({"error": error.mensaje}, **error.extra))
        except sqlite3.Error as error:
            sys.stderr.write("Error de base de datos: %s\n" % error)
            self._json(500, {"error": "No se pudo completar la operación en la base de datos"})

    def do_GET(self):
        self._despachar({
            "/": self._raiz, "/api/publico": self._publico, "/api/sesion": self._estado_sesion,
            "/api/estado": self._estado,
        })

    def do_POST(self):
        self._despachar({
            "/api/sesion": self._entrar, "/api/sesion/crear": self._crear_clave, "/api/donar": self._donar,
            "/api/operaciones": self._operaciones,
        })

    def do_DELETE(self):
        self._despachar({"/api/sesion": self._salir})

    # ---------- API ----------
    def _raiz(self, conn):
        self.send_response(302)
        self.send_header("Location", "/src/index.html")
        self.end_headers()

    def _publico(self, conn):
        self._json(200, db.leer_publico(conn))

    def _estado(self, conn):
        self._exigir_sesion()
        self._json(200, db.leer_estado(conn))

    def _operaciones(self, conn):
        self._exigir_sesion()
        cuerpo = self._cuerpo_json()
        try:
            self._json(200, db.aplicar_operaciones(conn, cuerpo.get("operaciones") if isinstance(cuerpo, dict) else None))
        except ValueError as error:
            raise ErrorHttp(400, str(error)) from None

    def _donar(self, conn):
        resultado, errores = db.registrar_donacion_publica(conn, self._cuerpo_json())
        if errores:
            raise ErrorHttp(422, "Datos no válidos", errores=errores)
        self._json(200, resultado)

    def _estado_sesion(self, conn):
        self._json(200, {"configurada": sesion.clave_configurada(conn), "autenticado": self._autenticado()})

    def _entrar(self, conn):
        espera = sesion.bloqueado()
        if espera:
            raise ErrorHttp(429, "Demasiados intentos. Espera %d segundos." % espera)
        if not sesion.clave_configurada(conn):
            raise ErrorHttp(409, "Todavía no hay contraseña: créala primero")
        cuerpo = self._cuerpo_json()
        if not sesion.comprobar_clave(conn, cuerpo.get("clave") if isinstance(cuerpo, dict) else None):
            raise ErrorHttp(401, "Contraseña incorrecta")
        self._json(200, {"ok": True}, [("Set-Cookie", sesion.cabecera_cookie(sesion.abrir_sesion()))])

    def _crear_clave(self, conn):
        if sesion.clave_configurada(conn):
            raise ErrorHttp(409, "Ya hay una contraseña configurada")
        cuerpo = self._cuerpo_json()
        try:
            sesion.guardar_clave(conn, cuerpo.get("clave") if isinstance(cuerpo, dict) else None)
        except ValueError as error:
            raise ErrorHttp(400, str(error)) from None
        self._json(200, {"ok": True}, [("Set-Cookie", sesion.cabecera_cookie(sesion.abrir_sesion()))])

    def _salir(self, conn):
        sesion.cerrar_sesion(sesion.token_de_cabecera(self.headers.get("Cookie")))
        self._json(200, {"ok": True}, [("Set-Cookie", sesion.cabecera_cookie("", 0))])

    # ---------- estáticos ----------
    @staticmethod
    def _es_publico(destino):
        if any(destino == (RAIZ / f).resolve() for f in FICHEROS_PUBLICOS):
            return True
        return any(destino.is_relative_to((RAIZ / c).resolve()) for c in CARPETAS_PUBLICAS)

    def _estatico(self, ruta):
        # Se valida la ruta ya resuelta (sin "..") para que no se pueda salir de las carpetas públicas.
        try:
            destino = (RAIZ / unquote(ruta).lstrip("/")).resolve()
        except (ValueError, OSError):  # ruta con caracteres no válidos (p. ej. byte nulo)
            raise ErrorHttp(404, "No encontrado") from None
        if not destino.is_file() or not self._es_publico(destino):
            raise ErrorHttp(404, "No encontrado")
        tipo = mimetypes.guess_type(destino.name)[0] or "application/octet-stream"
        if tipo.startswith("text/") or tipo in ("application/javascript", "text/javascript"):
            tipo += "; charset=utf-8"
        self._enviar(200, destino.read_bytes(), tipo)

    def log_message(self, formato, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), formato % args))


def main():
    conn = db.conectar()  # crea el fichero y las tablas si no existen
    if "--restablecer-clave" in sys.argv:
        sesion.restablecer_clave(conn)
        conn.close()
        print("Contraseña eliminada: se te pedirá crear una nueva al abrir el área de la ONG.")
        return
    conn.close()
    try:
        servidor = ServidorLocal(("127.0.0.1", PUERTO), Manejador)
    except OSError:
        sys.exit("El puerto %d ya esta en uso: ya hay un servidor en marcha. Cierralo o usa otro con PORT." % PUERTO)
    print("Aplicacion en http://localhost:%d  (base de datos: %s)" % (PUERTO, db.RUTA_DB))
    print("Pulsa Ctrl+C para parar.")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")


if __name__ == "__main__":
    main()
