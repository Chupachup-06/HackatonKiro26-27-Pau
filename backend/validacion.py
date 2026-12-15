"""Validación en el servidor: segunda barrera tras la del frontend (src/js/domain/esquemas.js).

Replica las reglas del frontend para que una petición manipulada no pueda guardar datos que la interfaz rechazaría.
Solo librería estándar.
"""
import re
from datetime import date

FORMAS_PAGO = ("transferencia", "tarjeta", "domiciliacion", "bizum", "efectivo")
PERIODICIDADES = ("puntual", "mensual", "trimestral", "anual")

MAX_IMPORTE_CENTIMOS = 100_000_000  # 1.000.000 €: evita desbordamientos y errores de tecleo
MAX_TEXTO = 300
MAX_MISION = 2000
MAX_LOGO = 400_000
MAX_MOTIVO = 200
MAX_OPERACIONES = 5000
FORMAS_PAGO_ONLINE = tuple(f for f in FORMAS_PAGO if f != "efectivo")
NUMERO_CERTIFICADO = re.compile(r"^\d{4}-\d{4,}$")

_LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE"
_CONTROL_CIF = "JABCDEFGHI"
_CIF_SOLO_LETRA = "KPQRSNW"
_CIF_SOLO_DIGITO = "ABEH"
_CIF_TIPOS = "ABCDEFGHJNPQRSUVW"


def normalizar_nif(valor):
    return re.sub(r"[\s-]", "", str(valor or "").upper())


def _es_dni_nie(nif):
    m = re.fullmatch(r"([XYZ]|\d)(\d{7})([A-Z])", nif)
    if not m:
        return False
    prefijo = {"X": "0", "Y": "1", "Z": "2"}.get(m.group(1), m.group(1))
    return _LETRAS_DNI[int(prefijo + m.group(2)) % 23] == m.group(3)


def _es_cif(nif):
    m = re.fullmatch(r"([A-Z])(\d{7})([0-9A-Z])", nif)
    if not m or m.group(1) not in _CIF_TIPOS:
        return False
    suma = 0
    for i, c in enumerate(m.group(2)):
        d = int(c)
        if i % 2 == 0:
            d *= 2
            d = d // 10 + d % 10
        suma += d
    control = (10 - suma % 10) % 10
    tipo, c = m.group(1), m.group(3)
    if tipo in _CIF_SOLO_LETRA:
        return c == _CONTROL_CIF[control]
    if tipo in _CIF_SOLO_DIGITO:
        return c == str(control)
    return c in (str(control), _CONTROL_CIF[control])


def es_nif_valido(valor):
    nif = normalizar_nif(valor)
    return _es_dni_nie(nif) or _es_cif(nif)


def es_cif_valido(valor):
    return _es_cif(normalizar_nif(valor))


def _texto(valor, campo, maximo=MAX_TEXTO, obligatorio=True):
    if not isinstance(valor, str):
        raise ValueError("%s no es válido." % campo)
    if obligatorio and not valor.strip():
        raise ValueError("%s es obligatorio." % campo)
    if len(valor) > maximo:
        raise ValueError("%s es demasiado largo." % campo)


def _fecha(valor):
    if not isinstance(valor, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", valor):
        raise ValueError("La fecha no es válida.")
    try:
        date.fromisoformat(valor)
    except ValueError:
        raise ValueError("La fecha no es válida.") from None


def validar_entidad(e):
    if not isinstance(e, dict):
        raise ValueError("La entidad no es válida.")
    for campo in ("denominacion", "domicilio"):
        _texto(e.get(campo), "El campo " + campo)
    if not es_cif_valido(e.get("nif")):
        raise ValueError("El CIF de la entidad no es válido.")
    if not isinstance(e.get("acogidaLey49"), bool):
        raise ValueError("La acogida a la Ley 49/2002 no es válida.")
    for campo in ("email", "telefono"):
        _texto(e.get(campo, ""), "El campo " + campo, obligatorio=False)
    _texto(e.get("mision", ""), "La misión", MAX_MISION, obligatorio=False)
    _texto(e.get("logo", ""), "El logotipo", MAX_LOGO, obligatorio=False)
    logo = e.get("logo", "")
    if logo and not re.match(r"^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$", logo):
        raise ValueError("El logotipo no es una imagen válida.")


def validar_donante(d):
    if not isinstance(d, dict):
        raise ValueError("Un donante no es válido.")
    _texto(d.get("id"), "El id del donante", 64)
    _texto(d.get("nombre"), "El nombre del donante")
    _texto(d.get("domicilio"), "El domicilio del donante")
    if not es_nif_valido(d.get("nif")):
        raise ValueError("El NIF de un donante no es válido.")
    if d.get("consentimiento") is not True:
        raise ValueError("Falta el consentimiento de un donante.")
    _texto(d.get("versionConsentimiento", ""), "La versión del consentimiento", 32, obligatorio=False)


def validar_donacion(d):
    if not isinstance(d, dict):
        raise ValueError("Una donación no es válida.")
    _texto(d.get("id"), "El id de la donación", 64)
    _texto(d.get("donanteId"), "El donante de la donación", 64)
    _fecha(d.get("fecha"))
    importe = d.get("importeCentimos")
    if isinstance(importe, bool) or not isinstance(importe, int) or not 0 < importe <= MAX_IMPORTE_CENTIMOS:
        raise ValueError("El importe de una donación no es válido.")
    if d.get("formaPago") not in FORMAS_PAGO:
        raise ValueError("La forma de pago no es válida.")
    if d.get("periodicidad", "puntual") not in PERIODICIDADES:
        raise ValueError("La periodicidad no es válida.")
    numero = d.get("numero", "")
    if numero and not (isinstance(numero, str) and NUMERO_CERTIFICADO.match(numero)):
        raise ValueError("El número de donación no es válido.")
    anulada = d.get("anulada", False)
    if not isinstance(anulada, bool):
        raise ValueError("El estado de anulación no es válido.")
    if anulada:
        _texto(d.get("motivoAnulacion"), "El motivo de la anulación", MAX_MOTIVO)
        _fecha(d.get("fechaAnulacion"))


def validar_operaciones(operaciones):
    """Valida la lista de cambios que envía el frontend (ver db.aplicar_operaciones). Lanza ValueError."""
    if not isinstance(operaciones, list) or len(operaciones) > MAX_OPERACIONES:
        raise ValueError("La lista de operaciones no es válida.")
    for operacion in operaciones:
        if not isinstance(operacion, dict):
            raise ValueError("Una operación no es válida.")
        tipo = operacion.get("op")
        if tipo == "borrar_todo":
            continue
        if tipo == "guardar_entidad":
            validar_entidad(operacion.get("datos"))
        elif tipo == "borrar_entidad":
            continue
        elif tipo == "guardar_donante":
            validar_donante(operacion.get("datos"))
        elif tipo == "guardar_donacion":
            validar_donacion(operacion.get("datos"))
        elif tipo == "borrar_donante":
            _texto(operacion.get("id"), "El id del donante", 64)
        else:
            raise ValueError("Operación desconocida.")


def validar_donacion_publica(d):
    """Datos que envía una persona donante desde la página pública. Devuelve {campo: mensaje} (vacío si es válido)."""
    errores = {}
    if not isinstance(d, dict):
        return {"_general": "Los datos no son válidos."}
    for campo, etiqueta in (("nombre", "El nombre"), ("domicilio", "El domicilio fiscal")):
        try:
            _texto(d.get(campo), etiqueta)
        except ValueError as e:
            errores[campo] = str(e)
    if not es_nif_valido(d.get("nif")):
        errores["nif"] = "El NIF/NIE/CIF no es válido."
    importe = d.get("importeCentimos")
    if isinstance(importe, bool) or not isinstance(importe, int) or not 0 < importe <= MAX_IMPORTE_CENTIMOS:
        errores["importe"] = "El importe no es válido."
    if d.get("formaPago") not in FORMAS_PAGO_ONLINE:
        errores["formaPago"] = "La forma de pago no es válida."
    if d.get("periodicidad", "puntual") not in PERIODICIDADES:
        errores["periodicidad"] = "Periodicidad no válida."
    if d.get("consentimiento") is not True:
        errores["consentimiento"] = "Debes aceptar el tratamiento de datos para guardar."
    try:
        _texto(d.get("versionConsentimiento", ""), "La versión del consentimiento", 32, obligatorio=False)
    except ValueError as e:
        errores["consentimiento"] = str(e)
    return errores
