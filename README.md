# Le Cellier
Application web installable : une viande ou un plat, et les bouteilles de la cave à privilégier.

- `cellier.xlsx` : la cave (onglet `Inventaire`) et les accords (onglet `Accords`). L'application le lit directement.
- Accords volontairement généraux, par style de vin.
- `mouvements.json` : bouteilles bues, ajoutées ou déplacées depuis l'application, par-dessus l'Excel. Pour les intégrer : `python3 -I outils/consolider.py .` puis envoyer les deux fichiers.
- Bibliothèques incluses : fflate (MIT) et Tesseract.js (Apache 2.0, dossier `ocr`).
