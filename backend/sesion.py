"""Acceso al área de la ONG: contraseña con hash PBKDF2 y sesiones en memoria. Solo librería estándar.

No hay contraseñas ni secretos en el repositorio: la contraseña la crea la persona responsable la primera vez
que abre el área de la ONG y solo se guarda su hash (con sal) en la base de datos local.
"""
import hashlib
import hmac
import secrets
import threading
import time

ITERACIONES = 310_000
LONGITUD_MINIMA = 8
LONGITUD_MAXIMA = 200
DURACION_SESION = 8 * 3600  # segundos
INTENTOS_MAXIMOS = 5
BLOQUEO = 60  # segundos tras agotar los intentos
NOMBRE_COOKIE = "sesion"

_cerrojo = threading.Lock()
_sesiones = {}  # token -> caducidad
_fallos = {"intentos": 0, "hasta": 0.0}


def _hash(clave, sal, iteraciones):
    return hashlib.pbkdf2_hmac("sha256", clave.encode("utf-8"), sal, iteraciones).hex()


def validar_clave_nueva(clave):
    if not isinstance(clave, str) or len(clave) < LONGITUD_MINIMA:
        raise ValueError("La contraseña debe tener al menos %d caracteres." % LONGITUD_MINIMA)
    if len(clave) > LONGITUD_MAXIMA:
        raise ValueError("La contraseña es demasiado larga.")


def clave_configurada(conn):
    return conn.execute("SELECT 1 FROM usuario WHERE id = 1").fetchone() is not None


def guardar_clave(conn, clave):
    """Guarda el hash de la contraseña. Solo si todavía no hay ninguna (lo comprueba la llamada)."""
    validar_clave_nueva(clave)
    sal = secrets.token_bytes(16)
    with conn:
        conn.execute("INSERT INTO usuario (id, hash, sal, iteraciones) VALUES (1, ?, ?, ?)",
                     (_hash(clave, sal, ITERACIONES), sal.hex(), ITERACIONES))


def restablecer_clave(conn):
    with conn:
        conn.execute("DELETE FROM usuario")
    with _cerrojo:
        _sesiones.clear()


def bloqueado():
    """Segundos que faltan para poder reintentar, o 0."""
    with _cerrojo:
        return max(0, int(_fallos["hasta"] - time.time()) + 1) if _fallos["hasta"] > time.time() else 0


def comprobar_clave(conn, clave):
    fila = conn.execute("SELECT hash, sal, iteraciones FROM usuario WHERE id = 1").fetchone()
    if fila is None or not isinstance(clave, str) or len(clave) > LONGITUD_MAXIMA:
        ok = False
    else:
        ok = hmac.compare_digest(_hash(clave, bytes.fromhex(fila["sal"]), fila["iteraciones"]), fila["hash"])
    with _cerrojo:
        if ok:
            _fallos.update(intentos=0, hasta=0.0)
        else:
            _fallos["intentos"] += 1
            if _fallos["intentos"] >= INTENTOS_MAXIMOS:
                _fallos.update(intentos=0, hasta=time.time() + BLOQUEO)
    return ok


def abrir_sesion():
    token = secrets.token_urlsafe(32)
    with _cerrojo:
        _sesiones[token] = time.time() + DURACION_SESION
    return token


def sesion_valida(token):
    with _cerrojo:
        caduca = _sesiones.get(token)
        if caduca is None:
            return False
        if caduca < time.time():
            del _sesiones[token]
            return False
        return True


def cerrar_sesion(token):
    with _cerrojo:
        _sesiones.pop(token, None)


def token_de_cabecera(cabecera_cookie):
    for trozo in (cabecera_cookie or "").split(";"):
        nombre, _, valor = trozo.strip().partition("=")
        if nombre == NOMBRE_COOKIE:
            return valor
    return None


def cabecera_cookie(token, max_age=DURACION_SESION):
    return "%s=%s; HttpOnly; SameSite=Strict; Path=/; Max-Age=%d" % (NOMBRE_COOKIE, token, max_age)
