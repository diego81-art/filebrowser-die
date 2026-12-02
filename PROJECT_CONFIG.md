# FileBrowser Quantum — Mobile-Fix (`filebrowser-die`)

Personalizzazione di [gtsteffaniak/filebrowser](https://github.com/gtsteffaniak/filebrowser.git) sul branch dedicato `mobile-fix`, pensata per replicare su smartphone l'esperienza di un file manager Android moderno (stile **FileManager+**) mantenendo inalterata la resa desktop e tutte le funzionalità backend per il deploy su **NAS UGREEN**.

---

## 1. Funzionalità Implementate e File Modificati

### A. Switch Vista Elenco / Griglia con Slider Dimensione Icone & Badge Video
- **`frontend/src/views/bars/Default.vue`**
  - Aggiunto **menu rapido di visualizzazione** (stile **bottom-sheet** su mobile `<= 768px`, popover su desktop) accessibile dalla barra superiore sia in area privata che nelle condivisioni pubbliche.
  - Permette di passare istantaneamente tra **Elenco** (`list`/`compact`), **Mosaico/Normale** (`normal`) e **Griglia/Galleria** (`gallery`/`icons`), con **slider continuo `1–9`** per ridimensionare dinamicamente miniature e colonne.
  - Aggiunta la **barra azioni superiore per selezione multipla** (`multi-select-header`) con contatore selezionati, **Seleziona tutto / Deseleziona tutto**, **Scarica selezionati** e menu rapido (`more_vert`).
- **`frontend/src/store/getters.ts`**, **`frontend/src/store/mutations.ts`**, **`frontend/src/store/types.ts`**, **`frontend/src/views/Files.vue`**
  - Sbloccato il cambio vista per i visitatori delle condivisioni pubbliche (`viewModeChangeLocked`) con persistenza in `sessionStorage` per la sessione corrente della condivisione (`shareViewMode_<hash>`, `shareGallerySize_<hash>`), così la vista scelta rimane attiva navigando nelle sottocartelle.
- **`frontend/src/composables/useListingLayout.ts`**
  - Ricalibrato il calcolo delle celle su mobile per supportare da 4–5 colonne compatte fino a 1–2 colonne grandi al variare dello slider `1–9`.
- **`frontend/src/components/files/Icon.vue`**
  - Aggiunto badge **Play** (`.video-play-badge` con icona `play_arrow`) centrato sulle miniature video per distinguerle chiaramente dalle foto in tutte le viste.
- **`frontend/src/public/fonts/material-symbols-core-filled.woff2`**, **`frontend/src/utils/icon-inventory-core.json`**
  - Rigenerato il subset del font Material Symbols (`npm run icons:sync`) per includere le nuove icone (`rotate_right`, `deselect`, `photo_size_select_small`, `photo_size_select_large`).

### B. Navigazione Cartelle nelle Condivisioni Pubbliche
- **`frontend/src/components/files/Breadcrumbs.vue`**
  - Barra breadcrumb sempre attiva nelle cartelle condivise (mostra la home condivisa anche alla root `/` e il percorso cliccabile nelle sottocartelle).
  - Aggiunto pulsante rapido **Indietro / Cartella superiore** (`.breadcrumb-up-button` con `arrow_back`) che naviga alla cartella padre tramite `vue-router` (`router.push`), compatibile con il tasto Indietro del browser mobile.
- **`frontend/src/views/files/ListingView.vue`**
  - Aggiornato il calcolo dinamico `padding-top` di `containerStyles` per evitare sovrapposizioni tra breadcrumb e contenuto alla root delle condivisioni pubbliche.

### C. Lightbox Foto su Sfondo Nero Puro (`#000000`) & Streaming Video con Download
- **`frontend/src/views/files/Preview.vue`**, **`frontend/src/views/Layout.vue`**, **`frontend/src/store/state.ts`**
  - Viewer foto a schermo intero su **sfondo nero puro (`#000000`)** con barra superiore minimale tap-to-hide (pulsante Indietro, nome file, **Rotazione 90°**, **Download diretto**, Slideshow e Altro).
  - Aggiunto pulsante dedicato **Scarica** (`.video-download-fab`) ben visibile durante la riproduzione video sia per utenti autenticati sia su link condivisi.
- **`frontend/src/components/files/ExtendedImage.vue`**
  - Supporto alla prop `rotation` (`0° / 90° / 180° / 270°`) con adattamento automatico della scala (`getRotatedFitScale`) per evitare tagli verticali/orizzontali su schermi stretti, mantenendo pinch-to-zoom, doppio tap e swipe prev/next/close.
- **`frontend/src/views/files/plyrViewer.vue`**
  - Aggiunto `preload="metadata"` sul tag `<video>` per streaming HTTP Range immediato su browser mobile e ottimizzato il padding/touch-target dei controlli Plyr.

### D. Touch Gestures: Long-Press Multi-Selezione, Checkbox Dinamiche & Menu Tre Puntini
- **`frontend/src/components/files/ListingItem.vue`**
  - Su mobile (`getters.isMobile()`), il singolo tap apre subito cartelle, foto e video quando non è attiva la selezione multipla.
  - **Long-press (450ms)** abilitato su tutti i dispositivi touch (Android e iOS, non solo Safari): attiva `state.multiple = true`, seleziona l'elemento e mostra le **checkbox** su tutti gli elementi.
  - Quando nessun elemento resta selezionato o si esce dalla modalità multipla, le checkbox scompaiono automaticamente lasciando le icone normali.
  - Aggiunta icona **tre puntini** (`.item-more-btn` / `more_vert`) sugli elementi su mobile per aprire istantaneamente il menu rapido contestuale (Download / Info / Condividi / Azioni).
- **`frontend/src/composables/useListingContextMenu.ts`**
  - Evitata la doppia apertura del menu contestuale su evento nativo `contextmenu` durante il long-press su `.listing-item` su Android.

### E. Validità Temporale Link di Condivisione (Ore / Giorni / Permanente)
- **`frontend/src/components/prompts/Share.vue`**
  - Aggiunta l'opzione esplicita **Permanente (`permanent`)** accanto a **Ore (`hours`)**, **Giorni (`days`)** e **Minuti (`minutes`)** sia in creazione sia in modifica di un link condiviso, disabilitando il campo numerico quando è selezionata la modalità permanente.
- **`backend/internal/web/share.go`**
  - Allineata l'API backend (`sharePostHandler` e `shareExpireFromRequest`) affinché `unit: "permanent"` o `expires: "0"` impostino correttamente `Expire = 0` (nessuna scadenza) sia alla creazione sia quando si modifica una condivisione esistente per renderla permanente.

### F. Ottimizzazioni Responsive CSS Generali (`< 768px`)
- **`frontend/src/css/listing.css`**, **`frontend/src/css/mobile.css`**, **`frontend/src/components/Shelf.vue`**, **`frontend/src/components/files/ListingHeader.vue`**, **`frontend/src/components/ContextMenu.vue`**, **`frontend/src/components/StatusBar.vue`**, **`frontend/src/components/files/nextPrevious.vue`**, **`frontend/src/components/prompts/Prompts.vue`**, **`frontend/src/components/sidebar/Sidebar.vue`**, **`frontend/src/components/files/ShareInfo.vue`**, **`frontend/src/components/prompts/ShareInfo.vue`**
  - Ottimizzati spaziatura griglie, contrasto titoli su miniature foto con gradiente inferiore, dimensioni touch target (`>= 40–44px`), modali `dvw`/`dvh` con tastiera virtuale aperta, safe-area inset e layout delle card informative nelle condivisioni pubbliche.

---

## 2. Stato Verifiche e Build

- **Frontend TypeScript (`npm run typecheck`)**: superato senza errori.
- **Frontend Icon Subset (`npm run icons:check`)**: aggiornato e verificato (`185` icone core).
- **Frontend Production Build (`npm run build`)**: compilato con successo tramite Vite (`dist/`).
- **Frontend Unit Tests (`npm run test`)**: `98` file di test, `742` test superati con Vitest.
- **Backend Go & Docker (`_docker/Dockerfile`)**: verificato `_docker/Dockerfile` multi-stage (`ffmpeg` + `golang:alpine` + `node:slim` + `alpine:latest` con `USER filebrowser` UID 1000, porta `80`). *(Nota: in questo ambiente Windows locale non sono installati `go` né `docker`; la compilazione completa backend + frontend avviene automaticamente eseguendo `docker build` sull'host Docker o sul NAS).*

---

## 3. Comandi per Test Locale, Build Docker e Backup `.tar` (NAS UGREEN)

### Anteprima locale frontend (Vite dev server per test rapido su smartphone in LAN)
```bash
cd frontend
npm run dev -- --host
```

### Build immagine Docker autonoma (`filebrowser-die:latest`)
Dalla root del repository (`D:\AI\Progetti\File_Browser_Die`):
```bash
docker build --build-arg="VERSION=mobile-fix" --build-arg="REVISION=local" -t filebrowser-die:latest -f _docker/Dockerfile .
```

*(Opzionale per NAS UGREEN ARM64, se compili da PC x86_64:)*
```bash
docker buildx build --platform linux/arm64 --build-arg="VERSION=mobile-fix" --build-arg="REVISION=local" -t filebrowser-die:latest -f _docker/Dockerfile --load .
```

### Esportazione immagine in file `.tar` per backup e import su NAS UGREEN
```bash
docker save -o filebrowser-die-latest.tar filebrowser-die:latest
```

Per importare l'immagine sul NAS UGREEN (via SSH o interfaccia Docker del NAS):
```bash
docker load -i filebrowser-die-latest.tar
```

### Deploy automatico tramite GitHub Container Registry (GHCR)
Il workflow `.github/workflows/docker-publish.yml` compila e pubblica automaticamente l'immagine `linux/amd64` su GHCR ad ogni `push` su `main` o `mobile-fix`.

Per scaricare ed eseguire l'immagine direttamente dal NAS UGREEN:
```bash
docker pull ghcr.io/diego81-art/filebrowser-die:latest
```
