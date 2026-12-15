"""Tests del backend (solo librería estándar): python -m unittest discover -s tests -p "test_backend.py"."""
import http.client
import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

import db  # noqa: E402
import servidor  # noqa: E402
import sesion  # noqa: E402
import validacion  # noqa: E402

CLAVE = "clave-de-prueba-1"


def entidad(**extra):
    return dict({"denominacion": "Entidad Ficticia", "nif": "G12345674", "domicilio": "Calle Ficticia 1, 28001 Madrid",
                 "acogidaLey49": True}, **extra)


def donante(id="dn1", nif="12345678Z", nombre="Ana Ficticia"):
    return {"id": id, "nombre": nombre, "nif": nif, "domicilio": "Calle 2, 28001 Madrid", "consentimiento": True,
            "versionConsentimiento": "2026-12-15"}


def donacion(id="do1", donante_id="dn1", numero="2026-0001", **extra):
    return dict({"id": id, "donanteId": donante_id, "fecha": "2026-03-15", "importeCentimos": 5000,
                 "formaPago": "bizum", "periodicidad": "puntual", "numero": numero}, **extra)


def ops_basicas():
    return [{"op": "guardar_entidad", "datos": entidad()}, {"op": "guardar_donante", "datos": donante()},
            {"op": "guardar_donacion", "datos": donacion()}]


def datos_publicos(**extra):
    return dict({"nombre": "Luis Imaginario", "nif": "87654321X", "domicilio": "Avenida Falsa 3, 46001 Valencia",
                 "importeCentimos": 2500, "formaPago": "tarjeta", "periodicidad": "puntual", "consentimiento": True,
                 "versionConsentimiento": "2026-12-15"}, **extra)


class ValidacionTest(unittest.TestCase):
    def test_nif(self):
        self.assertTrue(validacion.es_nif_valido("12345678Z"))
        self.assertTrue(validacion.es_nif_valido("x1234567l"))
        self.assertTrue(validacion.es_cif_valido("G12345674"))
        self.assertFalse(validacion.es_nif_valido("12345678A"))
        self.assertFalse(validacion.es_nif_valido("basura"))

    def test_operaciones_validas(self):
        validacion.validar_operaciones(ops_basicas() + [{"op": "borrar_donante", "id": "x"}, {"op": "borrar_todo"}])

    def test_rechaza_datos_invalidos(self):
        casos = {
            "fecha imposible": donacion(fecha="2026-13-45"),
            "importe enorme": donacion(importeCentimos=10 ** 30),
            "importe cero": donacion(importeCentimos=0),
            "importe booleano": donacion(importeCentimos=True),
            "forma de pago": donacion(formaPago="cripto"),
            "numero": donacion(numero="abc"),
            "anulada sin motivo": donacion(anulada=True, fechaAnulacion="2026-04-01"),
        }
        for nombre, datos in casos.items():
            with self.subTest(nombre), self.assertRaises(ValueError):
                validacion.validar_operaciones([{"op": "guardar_donacion", "datos": datos}])
        for nombre, datos in {"nif": donante(nif="12345678A"), "consentimiento": dict(donante(), consentimiento=False)}.items():
            with self.subTest(nombre), self.assertRaises(ValueError):
                validacion.validar_operaciones([{"op": "guardar_donante", "datos": datos}])
        with self.assertRaises(ValueError):
            validacion.validar_operaciones([{"op": "guardar_entidad", "datos": entidad(nif="12345678Z")}])
        with self.assertRaises(ValueError):
            validacion.validar_operaciones([{"op": "inventada"}])

    def test_donacion_publica(self):
        self.assertEqual(validacion.validar_donacion_publica(datos_publicos()), {})
        errores = validacion.validar_donacion_publica(
            datos_publicos(nif="1", importeCentimos=0, formaPago="efectivo", consentimiento=False))
        self.assertEqual(sorted(errores), ["consentimiento", "formaPago", "importe", "nif"])


class BaseDatosTest(unittest.TestCase):
    def setUp(self):
        self.carpeta = tempfile.TemporaryDirectory()
        self.conn = db.conectar(Path(self.carpeta.name) / "t.db")

    def tearDown(self):
        self.conn.close()
        self.carpeta.cleanup()

    def test_guardar_y_leer(self):
        db.aplicar_operaciones(self.conn, ops_basicas())
        estado = db.leer_estado(self.conn)
        self.assertEqual(estado["donaciones"][0]["numero"], "2026-0001")
        self.assertEqual(estado["donantes"][0]["versionConsentimiento"], "2026-12-15")

    def test_operaciones_no_pisan_otros_registros(self):
        db.aplicar_operaciones(self.conn, ops_basicas())
        # otra sesión añade un donante y una donación sin conocer los anteriores
        db.aplicar_operaciones(self.conn, [{"op": "guardar_donante", "datos": donante("dn2", "87654321X", "Luis")},
                                           {"op": "guardar_donacion", "datos": donacion("do2", "dn2", numero="")}])
        estado = db.leer_estado(self.conn)
        self.assertEqual(len(estado["donantes"]), 2)
        self.assertEqual(len(estado["donaciones"]), 2)

    def test_numero_ocupado_se_reasigna_y_se_avisa(self):
        db.aplicar_operaciones(self.conn, ops_basicas())
        db.aplicar_operaciones(self.conn, [{"op": "guardar_donante", "datos": donante("dn2", "87654321X", "Luis")}])
        resultado = db.aplicar_operaciones(self.conn, [{"op": "guardar_donacion", "datos": donacion("do2", "dn2")}])
        self.assertEqual(resultado["numeros"], {"do2": "2026-0002"})

    def test_el_numero_asignado_no_cambia(self):
        db.aplicar_operaciones(self.conn, ops_basicas())
        db.aplicar_operaciones(self.conn, [{"op": "guardar_donacion", "datos": donacion(numero="2026-0099", importeCentimos=7000)}])
        self.assertEqual(db.leer_estado(self.conn)["donaciones"][0]["numero"], "2026-0001")

    def test_donacion_anulada_no_se_modifica(self):
        db.aplicar_operaciones(self.conn, ops_basicas())
        anulada = donacion(anulada=True, motivoAnulacion="Duplicada", fechaAnulacion="2026-04-01")
        db.aplicar_operaciones(self.conn, [{"op": "guardar_donacion", "datos": anulada}])
        self.assertTrue(db.leer_estado(self.conn)["donaciones"][0]["anulada"])
        for cambio in (donacion(), dict(anulada, importeCentimos=9999)):
            with self.subTest(cambio=cambio.get("importeCentimos")), self.assertRaises(ValueError):
                db.aplicar_operaciones(self.conn, [{"op": "guardar_donacion", "datos": cambio}])

    def test_no_se_borra_un_donante_con_donaciones(self):
        db.aplicar_operaciones(self.conn, ops_basicas())
        with self.assertRaises(ValueError):
            db.aplicar_operaciones(self.conn, [{"op": "borrar_donante", "id": "dn1"}])
        db.aplicar_operaciones(self.conn, [{"op": "borrar_todo"}])
        self.assertEqual(db.leer_estado(self.conn)["donantes"], [])

    def test_operacion_fallida_no_deja_cambios(self):
        db.aplicar_operaciones(self.conn, ops_basicas())
        malas = [{"op": "guardar_donante", "datos": donante("dn2", "87654321X", "Luis")},
                 {"op": "guardar_donante", "datos": donante("dn3", "12345678Z", "Repetido")}]  # NIF repetido
        with self.assertRaises(ValueError):
            db.aplicar_operaciones(self.conn, malas)
        self.assertEqual(len(db.leer_estado(self.conn)["donantes"]), 1)

    def test_publico_sin_datos_personales_y_sin_anuladas(self):
        db.aplicar_operaciones(self.conn, ops_basicas() + [
            {"op": "guardar_donacion", "datos": donacion("do2", numero="", anulada=True, motivoAnulacion="Error",
                                                          fechaAnulacion="2026-04-01")}])
        publico = db.leer_publico(self.conn)
        self.assertEqual(publico["resumen"], {"totalCentimos": 5000, "numDonaciones": 1, "numDonantes": 1})
        self.assertNotIn("donantes", publico)
        self.assertNotIn("Ana", json.dumps(publico))

    def test_donacion_publica(self):
        db.aplicar_operaciones(self.conn, [{"op": "guardar_entidad", "datos": entidad()}])
        resultado, errores = db.registrar_donacion_publica(self.conn, datos_publicos(), hoy="2026-12-15")
        self.assertIsNone(errores)
        self.assertEqual(resultado["donaciones"][0]["numero"], "2026-0001")
        # mismo NIF, nombre (con otras mayúsculas) y domicilio: se reutiliza el donante
        resultado2, errores2 = db.registrar_donacion_publica(self.conn, datos_publicos(nombre="LUIS  imaginario"), hoy="2026-12-15")
        self.assertIsNone(errores2)
        self.assertEqual(len(resultado2["donaciones"]), 2)
        self.assertEqual(len(db.leer_estado(self.conn)["donantes"]), 1)
        # mismo NIF con otro nombre o con otro domicilio: se rechaza sin revelar nada
        for cambio in ({"nombre": "Otra Persona"}, {"domicilio": "Calle Distinta 9, 28001 Madrid"}):
            with self.subTest(cambio=cambio):
                res, err = db.registrar_donacion_publica(self.conn, datos_publicos(**cambio), hoy="2026-12-15")
                self.assertIsNone(res)
                self.assertEqual(list(err), ["nif"])

    def test_donacion_publica_exige_entidad_acogida(self):
        res, err = db.registrar_donacion_publica(self.conn, datos_publicos())
        self.assertIn("_general", err)
        db.aplicar_operaciones(self.conn, [{"op": "guardar_entidad", "datos": entidad(acogidaLey49=False)}])
        res, err = db.registrar_donacion_publica(self.conn, datos_publicos())
        self.assertIn("_general", err)

    def test_migracion_de_base_antigua(self):
        ruta = Path(self.carpeta.name) / "vieja.db"
        import sqlite3
        viejo = sqlite3.connect(ruta)
        viejo.executescript("""
            CREATE TABLE entidad (id INTEGER PRIMARY KEY CHECK (id = 1), denominacion TEXT NOT NULL, nif TEXT NOT NULL,
                domicilio TEXT NOT NULL, acogida_ley49 INTEGER NOT NULL);
            CREATE TABLE donantes (id TEXT PRIMARY KEY, nombre TEXT NOT NULL, nif TEXT NOT NULL UNIQUE,
                domicilio TEXT NOT NULL, consentimiento INTEGER NOT NULL);
            CREATE TABLE donaciones (id TEXT PRIMARY KEY, donante_id TEXT NOT NULL, fecha TEXT NOT NULL,
                importe_centimos INTEGER NOT NULL, forma_pago TEXT NOT NULL);
            INSERT INTO donantes VALUES ('d1', 'Ana', '12345678Z', 'C', 1);
            INSERT INTO donaciones VALUES ('o1', 'd1', '2025-01-01', 500, 'bizum');
        """)
        viejo.commit()
        viejo.close()
        conn = db.conectar(ruta)
        estado = db.leer_estado(conn)
        conn.close()
        self.assertEqual(estado["donaciones"][0]["numero"], "")
        self.assertEqual(estado["donaciones"][0]["periodicidad"], "puntual")


class SesionTest(unittest.TestCase):
    def setUp(self):
        self.carpeta = tempfile.TemporaryDirectory()
        self.conn = db.conectar(Path(self.carpeta.name) / "t.db")
        sesion._fallos.update(intentos=0, hasta=0.0)

    def tearDown(self):
        self.conn.close()
        self.carpeta.cleanup()

    def test_clave_se_guarda_con_hash(self):
        self.assertFalse(sesion.clave_configurada(self.conn))
        sesion.guardar_clave(self.conn, CLAVE)
        guardado = self.conn.execute("SELECT * FROM usuario").fetchone()
        self.assertNotIn(CLAVE, tuple(guardado))
        self.assertTrue(sesion.comprobar_clave(self.conn, CLAVE))
        self.assertFalse(sesion.comprobar_clave(self.conn, "otra-clave-distinta"))

    def test_clave_corta_se_rechaza(self):
        with self.assertRaises(ValueError):
            sesion.guardar_clave(self.conn, "corta")

    def test_bloqueo_tras_varios_fallos(self):
        sesion.guardar_clave(self.conn, CLAVE)
        for _ in range(sesion.INTENTOS_MAXIMOS):
            sesion.comprobar_clave(self.conn, "mala-clave-123")
        self.assertGreater(sesion.bloqueado(), 0)

    def test_sesion(self):
        token = sesion.abrir_sesion()
        self.assertTrue(sesion.sesion_valida(token))
        self.assertEqual(sesion.token_de_cabecera("otra=1; sesion=%s" % token), token)
        sesion.cerrar_sesion(token)
        self.assertFalse(sesion.sesion_valida(token))
        self.assertFalse(sesion.sesion_valida(None))


class ServidorTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.carpeta = tempfile.TemporaryDirectory()
        db.RUTA_DB = Path(cls.carpeta.name) / "t.db"
        cls.http = servidor.ServidorLocal(("127.0.0.1", 0), servidor.Manejador)
        cls.puerto = cls.http.server_address[1]
        servidor.HOSTS_PERMITIDOS = ("127.0.0.1:%d" % cls.puerto,)
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.carpeta.cleanup()

    def setUp(self):
        sesion._fallos.update(intentos=0, hasta=0.0)
        conn = db.conectar()
        with conn:
            conn.execute("DELETE FROM usuario")
        conn.close()

    def pedir(self, metodo, ruta, cuerpo=None, cookie=None, host=None, origen=None):
        cabeceras = {"Content-Type": "application/json", "Host": host or "127.0.0.1:%d" % self.puerto}
        if cookie:
            cabeceras["Cookie"] = cookie
        if origen:
            cabeceras["Origin"] = origen
        conexion = http.client.HTTPConnection("127.0.0.1", self.puerto)
        conexion.putrequest(metodo, ruta, skip_host=True)
        for nombre, valor in cabeceras.items():
            conexion.putheader(nombre, valor)
        datos = None if cuerpo is None else json.dumps(cuerpo).encode()
        if datos is not None:
            conexion.putheader("Content-Length", str(len(datos)))
        conexion.endheaders(datos)
        respuesta = conexion.getresponse()
        texto = respuesta.read()
        cookie_nueva = (respuesta.getheader("Set-Cookie") or "").split(";")[0] or None
        conexion.close()
        try:
            return respuesta.status, json.loads(texto), cookie_nueva
        except ValueError:
            return respuesta.status, texto, cookie_nueva

    def iniciar_sesion(self):
        codigo, _, cookie = self.pedir("POST", "/api/sesion/crear", {"clave": CLAVE})
        self.assertEqual(codigo, 200)
        return cookie

    def test_host_ajeno_se_rechaza(self):
        self.assertEqual(self.pedir("GET", "/api/publico", host="evil.example:%d" % self.puerto)[0], 403)
        self.assertEqual(self.pedir("POST", "/api/operaciones", {"operaciones": []}, host="evil.example")[0], 403)

    def test_origen_ajeno_se_rechaza(self):
        cookie = self.iniciar_sesion()
        codigo = self.pedir("POST", "/api/operaciones", {"operaciones": []}, cookie=cookie, origen="http://evil.example")[0]
        self.assertEqual(codigo, 403)

    def test_estado_y_operaciones_exigen_sesion(self):
        self.assertEqual(self.pedir("GET", "/api/estado")[0], 401)
        self.assertEqual(self.pedir("POST", "/api/operaciones", {"operaciones": []})[0], 401)

    def test_flujo_de_acceso(self):
        self.assertEqual(self.pedir("GET", "/api/sesion")[1], {"configurada": False, "autenticado": False})
        self.assertEqual(self.pedir("POST", "/api/sesion/crear", {"clave": "corta"})[0], 400)
        cookie = self.iniciar_sesion()
        self.assertEqual(self.pedir("GET", "/api/sesion", cookie=cookie)[1], {"configurada": True, "autenticado": True})
        self.assertEqual(self.pedir("POST", "/api/sesion/crear", {"clave": CLAVE})[0], 409)  # ya existe
        self.assertEqual(self.pedir("POST", "/api/sesion", {"clave": "mala-clave-123"})[0], 401)
        codigo, _, cookie2 = self.pedir("POST", "/api/sesion", {"clave": CLAVE})
        self.assertEqual(codigo, 200)
        self.assertEqual(self.pedir("GET", "/api/estado", cookie=cookie2)[0], 200)
        self.pedir("DELETE", "/api/sesion", cookie=cookie2)
        self.assertEqual(self.pedir("GET", "/api/estado", cookie=cookie2)[0], 401)

    def test_bloqueo_por_intentos(self):
        self.iniciar_sesion()
        codigos = [self.pedir("POST", "/api/sesion", {"clave": "mala-clave-123"})[0]
                   for _ in range(sesion.INTENTOS_MAXIMOS + 1)]
        self.assertEqual(codigos[-1], 429)

    def test_guardar_y_leer_con_sesion(self):
        cookie = self.iniciar_sesion()
        codigo, cuerpo, _ = self.pedir("POST", "/api/operaciones", {"operaciones": [
            {"op": "borrar_todo"}] + ops_basicas()}, cookie=cookie)
        self.assertEqual((codigo, cuerpo), (200, {"numeros": {}}))
        self.assertEqual(len(self.pedir("GET", "/api/estado", cookie=cookie)[1]["donaciones"]), 1)

    def test_importe_enorme_responde_400(self):
        cookie = self.iniciar_sesion()
        codigo = self.pedir("POST", "/api/operaciones", {"operaciones": [
            {"op": "guardar_donacion", "datos": donacion(importeCentimos=10 ** 30)}]}, cookie=cookie)[0]
        self.assertEqual(codigo, 400)

    def test_publico_y_donar_sin_sesion(self):
        cookie = self.iniciar_sesion()
        self.pedir("POST", "/api/operaciones", {"operaciones": [{"op": "borrar_todo"},
                                                                  {"op": "guardar_entidad", "datos": entidad()}]}, cookie=cookie)
        publico = self.pedir("GET", "/api/publico")[1]
        self.assertEqual(publico["entidad"]["denominacion"], "Entidad Ficticia")
        codigo, cuerpo, _ = self.pedir("POST", "/api/donar", datos_publicos())
        self.assertEqual(codigo, 200)
        self.assertEqual(cuerpo["donante"]["nif"], "87654321X")
        codigo, cuerpo, _ = self.pedir("POST", "/api/donar", datos_publicos(nombre="Otra Persona"))
        self.assertEqual((codigo, list(cuerpo["errores"])), (422, ["nif"]))
        self.assertEqual(self.pedir("POST", "/api/donar", datos_publicos(importeCentimos=-5))[0], 422)

    def test_no_sirve_la_base_de_datos(self):
        self.assertEqual(self.pedir("GET", "/data/donaciones.db")[0], 404)
        self.assertEqual(self.pedir("GET", "/backend/db.py")[0], 404)


if __name__ == "__main__":
    unittest.main()
