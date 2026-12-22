"""Gráficos de resultados.md, calculados desde las evidencias. Uso: python graficos.py"""
import csv
import re
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

AQUI = Path(__file__).parent
EVIDENCIAS = AQUI / "evidencias"
SALIDA = EVIDENCIAS / "graficos"
AZUL, NARANJA, TINTA, TENUE = "#257de0", "#f47230", "#191919", "#666666"

plt.rcParams.update({"font.size": 10, "text.color": TINTA, "axes.labelcolor": TENUE,
                     "xtick.color": TENUE, "ytick.color": TENUE, "axes.edgecolor": "#cccccc"})


def lienzo(titulo, eje_y):
    fig, ax = plt.subplots(figsize=(7.2, 3.8), dpi=200)
    ax.set_title(titulo, loc="left", fontsize=11, pad=24)
    ax.set_ylabel(eje_y)
    ax.spines[["top", "right", "left"]].set_visible(False)
    ax.tick_params(length=0)
    ax.grid(axis="y", color="#e8e8e8", linewidth=0.8)
    ax.set_axisbelow(True)
    return fig, ax


def agrupadas(ax, categorias, series):
    ancho = 0.34
    for i, (nombre, valores, color) in enumerate(series):
        x = [c + (i - 0.5) * (ancho + 0.03) for c in range(len(categorias))]
        barras = ax.bar(x, valores, ancho, label=nombre, color=color)
        ax.bar_label(barras, fmt="%.0f", padding=2, fontsize=9)
    ax.set_xticks(range(len(categorias)), categorias)
    ax.legend(frameon=False, ncols=2, loc="lower left", bbox_to_anchor=(0, 1.0))


def guardar(fig, nombre):
    fig.tight_layout()
    fig.savefig(SALIDA / nombre, facecolor="white")
    plt.close(fig)


SALIDA.mkdir(exist_ok=True)

k6 = (EVIDENCIAS / "k6-resumenes.txt").read_text(encoding="utf-8")
totales = re.findall(r"=== (\d+) usuarios.*?\ntotal\s+n=\s*\d+\s+p50=(\d+) ms\s+p95=(\d+) ms", k6)
assert len(totales) == 5
fig, ax = lienzo("Latencia de la API según usuarios concurrentes (5 corridas)", "milisegundos")
agrupadas(ax, [f"{u} usuarios" for u, _, _ in totales],
          [("p50", [int(t[1]) for t in totales], AZUL), ("p95", [int(t[2]) for t in totales], NARANJA)])
guardar(fig, "t1-latencia.png")

with open(EVIDENCIAS / "t2-pronostico.csv", encoding="utf-8") as f:
    frias = [int(r["ms"]) / 1000 for r in csv.DictReader(f) if r["tipo"] == "frio"]
assert len(frias) == 5
fig, ax = lienzo("Pronóstico en frío en Cloud Run (5 muestras)", "segundos")
barras = ax.bar([f"muestra {i}" for i in range(1, 6)], frias, 0.55, color=AZUL)
ax.bar_label(barras, labels=[f"{v:.1f}".replace(".", ",") for v in frias], padding=2, fontsize=9)
ax.axhline(30, color=TENUE, linewidth=1, linestyle=(0, (5, 4)))
ax.text(4.4, 30.6, "objetivo: menos de 30 s", ha="right", va="bottom", fontsize=9, color=TENUE)
ax.set_ylim(0, 34)
guardar(fig, "t2-frio.png")

t3 = (EVIDENCIAS / "t3-t4-resumen.txt").read_text(encoding="utf-8")
spa = {o: (int(a), int(b)) for o, a, b in re.findall(r"(cloudfront|vm)\s+HTML.*?carga completa p50=(\d+) p95=(\d+)", t3)}
assert len(spa) == 2
fig, ax = lienzo("Carga completa de la web: CloudFront y la VM (30 cargas cada una)", "milisegundos")
agrupadas(ax, ["p50", "p95"], [("CloudFront", list(spa["cloudfront"]), AZUL), ("VM", list(spa["vm"]), NARANJA)])
guardar(fig, "t3-spa.png")
