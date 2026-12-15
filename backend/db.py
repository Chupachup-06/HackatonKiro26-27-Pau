"""Acceso a la base de datos SQLite (fichero data/donaciones.db). Solo librería estándar.

Todo el SQL de la aplicación vive aquí y siempre está parametrizado.
"""
import os
import secrets
import sqlite3
from datetime import date
from pathlib import Path

import validacion

# DONACIONES_DB permite usar otra base de datos (p. ej. para pruebas) sin tocar la de verdad.
RUTA_DB = Path(os.environ.get("DONACIONES_DB") or Path(__file__).resolve().parent.parent / "data" / "donaciones.db")

ESQUEMA = """
CREATE TABLE IF NOT EXISTS entidad (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    denominacion  TEXT NOT NULL CHECK (length(trim(denominacion)) > 0),
    nif           TEXT NOT NULL CHECK (length(trim(nif)) > 0),
    domicilio     TEXT NOT NULL CHECK (length(trim(domicilio)) > 0),
    acogida_ley49 INTEGER NOT NULL CHECK (acogida_ley49 IN (0, 1)),
    mision        TEXT NOT NULL DEFAULT '',
    email         TEXT NOT NULL DEFAULT '',
    telefono      TEXT NOT NULL DEFAULT '',
    logo          TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS donantes (
    id             TEXT PRIMARY KEY,
    nombre         TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
    nif            TEXT NOT NULL UNIQUE CHECK (length(trim(nif)) > 0),
    domicilio      TEXT NOT NULL CHECK (length(trim(domicilio)) > 0),
    consentimiento INTEGER NOT NULL CHECK (consentimiento = 1),
    version_consentimiento TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS donaciones (
    id               TEXT PRIMARY KEY,
    donante_id       TEXT NOT NULL REFERENCES donantes(id),
    fecha            TEXT NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    importe_centimos INTEGER NOT NULL CHECK (importe_centimos > 0),
    forma_pago       TEXT NOT NULL CHECK (forma_pago IN ('transferencia','tarjeta','domiciliacion','bizum','efectivo')),
    periodicidad     TEXT NOT NULL DEFAULT 'puntual' CHECK (periodicidad IN ('puntual','mensual','trimestral','anual')),
    numero           TEXT NOT NULL DEFAULT '',
    anulada          INTEGER NOT NULL DEFAULT 0 CHECK (anulada IN (0, 1)),
    motivo_anulacion TEXT NOT NULL DEFAULT '',
    fecha_anulacion  TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS usuario (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    hash        TEXT NOT NULL,
    sal         TEXT NOT NULL,
    iteraciones INTEGER NOT NULL
);
"""

# Columnas añadidas después de la primera versión: (tabla, columna, definición).
COLUMNAS_NUEVAS = (
    ("entidad", "mision", "TEXT NOT NULL DEFAULT ''"),
    ("entidad", "email", "TEXT NOT NULL DEFAULT ''"),
    ("entidad", "telefono", "TEXT NOT NULL DEFAULT ''"),
    ("entidad", "logo", "TEXT NOT NULL DEFAULT ''"),
    ("donaciones", "periodicidad",
     "TEXT NOT NULL DEFAULT 'puntual' CHECK (periodicidad IN ('puntual','mensual','trimestral','anual'))"),
    ("donaciones", "numero", "TEXT NOT NULL DEFAULT ''"),
    ("donaciones", "anulada", "INTEGER NOT NULL DEFAULT 0 CHECK (anulada IN (0, 1))"),
    ("donaciones", "motivo_anulacion", "TEXT NOT NULL DEFAULT ''"),
    ("donaciones", "fecha_anulacion", "TEXT NOT NULL DEFAULT ''"),
    ("donantes", "version_consentimiento", "TEXT NOT NULL DEFAULT ''"),
)


def _migrar(conn):
    """Añade columnas e índices nuevos a bases de datos creadas con versiones anteriores."""
    for tabla, columna, definicion in COLUMNAS_NUEVAS:
        existentes = [f["name"] for f in conn.execute("PRAGMA table_info(%s)" % tabla)]  # nombres fijos, no de usuario
        if columna not in existentes:
            conn.execute("ALTER TABLE %s ADD COLUMN %s %s" % (tabla, columna, definicion))
    # El número de certificado no se puede repetir (los vacíos son donaciones aún sin numerar).
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_donaciones_numero ON donaciones(numero) WHERE numero <> ''")
    conn.commit()


def conectar(ruta=None):
    """Abre la base de datos (la crea si no existe) con claves foráneas activas."""
    ruta = Path(ruta or RUTA_DB)
    ruta.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(ruta)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(ESQUEMA)
    _migrar(conn)
    return conn


# ---------- lectura ----------
def _entidad(fila):
    return {
        "denominacion": fila["denominacion"], "nif": fila["nif"], "domicilio": fila["domicilio"],
        "acogidaLey49": bool(fila["acogida_ley49"]), "mision": fila["mision"], "email": fila["email"],
        "telefono": fila["telefono"], "logo": fila["logo"],
    }


def _donacion(f):
    datos = {
        "id": f["id"], "donanteId": f["donante_id"], "fecha": f["fecha"], "importeCentimos": f["importe_centimos"],
        "formaPago": f["forma_pago"], "periodicidad": f["periodicidad"], "numero": f["numero"],
    }
    if f["anulada"]:
        datos.update(anulada=True, motivoAnulacion=f["motivo_anulacion"], fechaAnulacion=f["fecha_anulacion"])
    return datos


def leer_estado(conn):
    """Estado completo con la misma forma que usa el frontend. Solo para la persona autenticada."""
    fila = conn.execute("SELECT * FROM entidad WHERE id = 1").fetchone()
    donantes = [
        {"id": f["id"], "nombre": f["nombre"], "nif": f["nif"], "domicilio": f["domicilio"],
         "consentimiento": bool(f["consentimiento"]), "versionConsentimiento": f["version_consentimiento"]}
        for f in conn.execute("SELECT * FROM donantes ORDER BY rowid")
    ]
    donaciones = [_donacion(f) for f in conn.execute("SELECT * FROM donaciones ORDER BY rowid")]
    return {"entidad": _entidad(fila) if fila else None, "donantes": donantes, "donaciones": donaciones}


def leer_publico(conn):
    """Lo que puede ver cualquier visitante: la ficha de la entidad y cifras agregadas (sin datos personales)."""
    fila = conn.execute("SELECT * FROM entidad WHERE id = 1").fetchone()
    total, num_donaciones, num_donantes = conn.execute(
        "SELECT COALESCE(SUM(importe_centimos), 0), COUNT(*), COUNT(DISTINCT donante_id) "
        "FROM donaciones WHERE anulada = 0"
    ).fetchone()
    return {
        "entidad": _entidad(fila) if fila else None,
        "resumen": {"totalCentimos": total, "numDonaciones": num_donaciones, "numDonantes": num_donantes},
    }


# ---------- numeración ----------
def _siguiente_numero(conn, anio):
    """Siguiente número correlativo AAAA-NNNN del ejercicio."""
    (maximo,) = conn.execute(
        "SELECT COALESCE(MAX(CAST(substr(numero, 6) AS INTEGER)), 0) FROM donaciones WHERE numero LIKE ?",
        (str(anio) + "-%",),
    ).fetchone()
    return "%s-%04d" % (anio, maximo + 1)


# ---------- escritura ----------
def _guardar_entidad(conn, e):
    conn.execute(
        "INSERT INTO entidad (id, denominacion, nif, domicilio, acogida_ley49, mision, email, telefono, logo) "
        "VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET denominacion = excluded.denominacion, "
        "nif = excluded.nif, domicilio = excluded.domicilio, acogida_ley49 = excluded.acogida_ley49, "
        "mision = excluded.mision, email = excluded.email, telefono = excluded.telefono, logo = excluded.logo",
        (e["denominacion"], validacion.normalizar_nif(e["nif"]), e["domicilio"], 1 if e["acogidaLey49"] else 0,
         e.get("mision", ""), e.get("email", ""), e.get("telefono", ""), e.get("logo", "")),
    )


def _guardar_donante(conn, d):
    conn.execute(
        "INSERT INTO donantes (id, nombre, nif, domicilio, consentimiento, version_consentimiento) "
        "VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, nif = excluded.nif, "
        "domicilio = excluded.domicilio, consentimiento = excluded.consentimiento, "
        "version_consentimiento = excluded.version_consentimiento",
        (d["id"], d["nombre"], validacion.normalizar_nif(d["nif"]), d["domicilio"], d.get("versionConsentimiento", "")),
    )


def _guardar_donacion(conn, d):
    """Guarda una donación y devuelve su número. Una donación anulada no se puede modificar ni reactivar.
    Si el número ya lo usa otra donación (dos sesiones a la vez) o falta, se asigna el siguiente libre."""
    previa = conn.execute("SELECT * FROM donaciones WHERE id = ?", (d["id"],)).fetchone()
    if previa and previa["anulada"]:
        igual = (d.get("anulada") is True and d["donanteId"] == previa["donante_id"] and d["fecha"] == previa["fecha"]
                 and d["importeCentimos"] == previa["importe_centimos"])
        if not igual:
            raise ValueError("Una donación anulada no se puede modificar.")
    numero = d.get("numero", "")
    if previa and previa["numero"] and numero != previa["numero"]:
        numero = previa["numero"]  # el número, una vez asignado, no cambia
    if numero:
        ocupado = conn.execute("SELECT 1 FROM donaciones WHERE numero = ? AND id <> ?", (numero, d["id"])).fetchone()
        if ocupado:
            numero = ""
    if not numero:
        numero = _siguiente_numero(conn, d["fecha"][:4])
    anulada = d.get("anulada") is True
    conn.execute(
        "INSERT INTO donaciones (id, donante_id, fecha, importe_centimos, forma_pago, periodicidad, numero, "
        "anulada, motivo_anulacion, fecha_anulacion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) "
        "ON CONFLICT(id) DO UPDATE SET donante_id = excluded.donante_id, fecha = excluded.fecha, "
        "importe_centimos = excluded.importe_centimos, forma_pago = excluded.forma_pago, "
        "periodicidad = excluded.periodicidad, numero = excluded.numero, anulada = excluded.anulada, "
        "motivo_anulacion = excluded.motivo_anulacion, fecha_anulacion = excluded.fecha_anulacion",
        (d["id"], d["donanteId"], d["fecha"], d["importeCentimos"], d["formaPago"], d.get("periodicidad", "puntual"),
         numero, 1 if anulada else 0, d.get("motivoAnulacion", "") if anulada else "",
         d.get("fechaAnulacion", "") if anulada else ""),
    )
    return numero


def aplicar_operaciones(conn, operaciones):
    """Aplica una lista de cambios en una única transacción (todo o nada) sin tocar el resto de datos, de modo que
    dos sesiones que editan registros distintos no se pisan. Devuelve {"numeros": {id_donacion: numero}} con los
    números que el servidor ha asignado o corregido. Lanza ValueError si algo no es válido."""
    validacion.validar_operaciones(operaciones)
    numeros = {}
    try:
        with conn:  # commit si todo va bien, rollback si falla
            for op in operaciones:
                tipo = op["op"]
                if tipo == "borrar_todo":
                    for tabla in ("donaciones", "donantes", "entidad"):
                        conn.execute("DELETE FROM %s" % tabla)  # nombres fijos
                elif tipo == "borrar_entidad":
                    conn.execute("DELETE FROM entidad")
                elif tipo == "guardar_entidad":
                    _guardar_entidad(conn, op["datos"])
                elif tipo == "guardar_donante":
                    _guardar_donante(conn, op["datos"])
                elif tipo == "guardar_donacion":
                    enviado = op["datos"].get("numero", "")
                    numero = _guardar_donacion(conn, op["datos"])
                    if numero != enviado:
                        numeros[op["datos"]["id"]] = numero
                elif tipo == "borrar_donante":
                    conn.execute("DELETE FROM donantes WHERE id = ?", (op["id"],))
    except sqlite3.IntegrityError as error:
        texto = str(error)
        if "donantes.nif" in texto:
            raise ValueError("Ya existe un donante con ese NIF.") from error
        if "FOREIGN KEY" in texto:
            raise ValueError("No se puede borrar un donante con donaciones, ni crear una donación sin donante.") from error
        raise ValueError("Datos no válidos: %s" % texto) from error
    return {"numeros": numeros}


def registrar_donacion_publica(conn, datos, hoy=None):
    """Donación hecha por la propia persona donante desde la página pública (pago simulado).

    Devuelve (resultado, errores): `errores` es {campo: mensaje} si no se puede registrar. Si el NIF ya existe solo se
    reutiliza el donante cuando coinciden nombre y domicilio: así nadie obtiene datos de otra persona.
    """
    errores = validacion.validar_donacion_publica(datos)
    if errores:
        return None, errores
    entidad = conn.execute("SELECT * FROM entidad WHERE id = 1").fetchone()
    if entidad is None:
        return None, {"_general": "La entidad todavía no ha configurado su ficha."}
    if not entidad["acogida_ley49"]:
        return None, {"_general": "La entidad no está acogida a la Ley 49/2002 y no puede emitir certificados."}

    def normal(texto):
        return " ".join(str(texto).lower().split())

    nif = validacion.normalizar_nif(datos["nif"])
    hoy = hoy or date.today().isoformat()
    try:
        with conn:
            existente = conn.execute("SELECT * FROM donantes WHERE nif = ?", (nif,)).fetchone()
            if existente:
                if (normal(existente["nombre"]) != normal(datos["nombre"])
                        or normal(existente["domicilio"]) != normal(datos["domicilio"])):
                    return None, {"nif": "Este NIF ya está registrado con otros datos. Contacta con la entidad."}
                donante_id = existente["id"]
            else:
                donante_id = secrets.token_hex(6)
                _guardar_donante(conn, {
                    "id": donante_id, "nombre": datos["nombre"].strip(), "nif": nif,
                    "domicilio": datos["domicilio"].strip(), "versionConsentimiento": datos.get("versionConsentimiento", ""),
                })
            donacion_id = secrets.token_hex(6)
            _guardar_donacion(conn, {
                "id": donacion_id, "donanteId": donante_id, "fecha": hoy, "importeCentimos": datos["importeCentimos"],
                "formaPago": datos["formaPago"], "periodicidad": datos.get("periodicidad", "puntual"),
            })
    except sqlite3.IntegrityError as error:
        return None, {"_general": "No se pudo registrar la donación: %s" % error}
    donante = conn.execute("SELECT * FROM donantes WHERE id = ?", (donante_id,)).fetchone()
    suyas = conn.execute("SELECT * FROM donaciones WHERE donante_id = ? ORDER BY rowid", (donante_id,)).fetchall()
    return {
        "donacionId": donacion_id,
        "entidad": _entidad(entidad),
        "donante": {"id": donante["id"], "nombre": donante["nombre"], "nif": donante["nif"],
                    "domicilio": donante["domicilio"], "consentimiento": True},
        "donaciones": [_donacion(f) for f in suyas],
    }, None
