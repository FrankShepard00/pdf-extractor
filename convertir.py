from PyPDF2 import PdfReader
from pathlib import Path
import re

CARPETA = Path("pdfs")
SALIDA = Path("txt_limpios")
SALIDA.mkdir(exist_ok=True)

def limpiar_texto(texto):
    lineas = texto.splitlines()
    limpias = []

    for linea in lineas:
        linea = linea.strip()

        if not linea:
            continue

        if re.fullmatch(r"\d+", linea):
            continue

        if "page " in linea.lower():
            continue

        if "página " in linea.lower():
            continue

        linea = re.sub(r"\s+", " ", linea)

        limpias.append(linea)

    texto = "\n".join(limpias)

    texto = re.sub(r"(?<!\n)\n(?!\n)", " ", texto)
    texto = re.sub(r"\s{2,}", " ", texto)

    texto = re.sub(r'(\w{3,})\s(\w{1,2})(?=\w{3,})', r'\1\2', texto)

    return texto.strip()

def procesar():
    pdfs = list(CARPETA.glob("*.pdf"))

    if not pdfs:
        print("No hay PDFs")
        return

    print(f"Encontrados: {len(pdfs)} PDFs\n")

    revisar = []

    for pdf in pdfs:
        try:
            reader = PdfReader(pdf)
            texto = ""

            for pagina in reader.pages:
                extraido = pagina.extract_text()
                if extraido:
                    texto += extraido + "\n"

            limpio = limpiar_texto(texto)

            archivo_salida = SALIDA / (pdf.stem + ".txt")
            archivo_salida.write_text(limpio, encoding="utf-8")

            chars = len(limpio)
            paginas = len(reader.pages)

            promedio = chars / paginas if paginas else 0

            print(f"{pdf.name}")
            print(f"  páginas: {paginas}")
            print(f"  caracteres: {chars}")
            print(f"  promedio/página: {int(promedio)}")

            if promedio < 700:
                revisar.append(pdf.name)
                print("  ⚠ revisar")

            print()

        except Exception as e:
            print(f"Error en {pdf.name}: {e}")

    if revisar:
        print("\nRevisar estos:")
        for r in revisar:
            print("-", r)

if __name__ == "__main__":
    procesar()