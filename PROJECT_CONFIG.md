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
  - Aggiunto badge **Play (`play_arrow`)** circolare semi-trasparente scuro posizionato in **basso a destra** sulle miniature e icone video (`video/*` e `.mp4`/`.mov`/`.webm`/`.mkv`/`.avi`) in tutte e 3 le viste (**Elenco** compatto, **Normale** e **Galleria**), proporzionato anche allo zoom minimo e con `pointer-events: none`.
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

### D. Touch Gestures: Long-Press Multi-Selezione, Checkbox Compatte & Barra Azioni Pulita
- **`frontend/src/components/files/ListingItem.vue`**
  - Su mobile (`getters.isMobile()`), il singolo tap apre subito cartelle, foto e video (Lightbox `#000000` invariata) quando non è attiva la selezione multipla.
  - **Rimossi i 3 puntini (`more_vert`) dalle miniature** per mantenere pulite le card in griglia.
  - **Long-press (450ms)** abilitato su tutti i dispositivi touch (Android e iOS) con feedback aptico `navigator.vibrate(25)`:
    - Fuori dalla modalità selezione: attiva **esclusivamente** la modalità selezione (`state.multiple = true`), seleziona l'elemento e imposta `anchorIndex` (`state.lastSelectedIndex`).
    - Già in modalità selezione (`state.multiple` o `selectedCount > 0`): seleziona l'intero **intervallo** compreso tra `anchorIndex` e l'elemento premuto (in avanti o indietro), **sommandolo** agli eventuali blocchi già selezionati senza deselezionare nulla (`mutations.addSelectedRange` / `mergeIndexRange` in `frontend/src/utils/listing/selection.ts`), poi aggiorna `anchorIndex`.
    - Tap singolo in modalità selezione: aggiunge o rimuove il singolo elemento; se aggiunto, aggiorna `anchorIndex`; alla chiusura o deselezione dell'ultimo elemento (`selectedCount === 0`), `anchorIndex` viene azzerato.
    - Un secondo long-press non apre mai il `ContextMenu` flottante.
  - **Checkbox circolare compatta (`22×22px`)** posizionata in alto a destra (`top: 8px; right: 8px`) sulle miniature con bordo sottile `1.5px` e spunta bianca `14px` quando selezionata; nascosta quando nessun elemento è selezionato.
  - Disabilitato il `draggable` nativo su mobile per evitare il ghost image al trascinamento.
- **`frontend/src/composables/useListingContextMenu.ts`**
  - Disabilitata completamente l'apertura del `ContextMenu` su eventi `contextmenu` / `touchstart` in modalità mobile (mantenendo invariato il click destro su desktop).
- **`frontend/src/views/bars/Default.vue`**
  - Quando `selectedCount > 0`:
    - **Su Smartphone (`isMobile`)**: la barra azioni superiore mostra **esclusivamente** chiusura selezione + contatore, **Seleziona tutto / Deseleziona tutto**, **Info** e **Scarica**.
    - **Su Desktop (`!isMobile`)**: oltre a selezione, Info e Scarica, mantiene disponibili le azioni complete direttamente nella barra superiore (**Condividi**, **Rinomina**, **Copia**, **Sposta**, **Elimina** e menu **Altro** `more_vert`).
  - Ricalibrate le dimensioni dei pulsanti mobile (`36×36px`, icone `20px`) in armonia con `StatusBar.vue`, `Breadcrumbs.vue`, `nextPrevious.vue` e `Preview.vue`.
- **`frontend/src/views/Layout.vue`**, **`frontend/src/components/files/Icon.vue`**, **`frontend/src/components/settings/UserProfilePreferences.vue`**, **`frontend/src/store/mutations.ts`**
  - Eliminata completamente da tutta l'app l'anteprima flottante al passaggio del mouse (`PopupPreview` / hover preview e relativa opzione profilo) sia su smartphone sia su desktop in qualsiasi vista.

### E. Validità Temporale Link di Condivisione (Ore / Giorni / Permanente)
- **`frontend/src/components/prompts/Share.vue`**
  - Aggiunta l'opzione esplicita **Permanente (`permanent`)** accanto a **Ore (`hours`)**, **Giorni (`days`)** e **Minuti (`minutes`)** sia in creazione sia in modifica di un link condiviso, disabilitando il campo numerico quando è selezionata la modalità permanente.
- **`backend/internal/web/share.go`**
  - Allineata l'API backend (`sharePostHandler` e `shareExpireFromRequest`) affinché `unit: "permanent"` o `expires: "0"` impostino correttamente `Expire = 0` (nessuna scadenza) sia alla creazione sia quando si modifica una condivisione esistente per renderla permanente.

### F. Ottimizzazioni Responsive CSS, Viste Compatte & Rimozione Banner PWA
- **`frontend/src/composables/useListingLayout.ts`**, **`frontend/src/css/listing.css`**, **`frontend/src/css/mobile.css`**, **`frontend/src/views/files/ListingView.vue`**, **`frontend/src/components/files/ListingItem.vue`**
  - **Vista Elenco (`list`/`compact`)**: ridotto di ~50% lo zoom di default (slider impostato automaticamente a `2`, `baseHeight`, `--icon-size` e `--icon-font-size` ridotti) per mantenere righe compatte e aderenti alla miniatura fin dalla prima apertura.
  - **Vista Normale (`normal`)**: mantenuto lo zoom di default a metà (`gallerySize = 5`), eliminati margini/ombre delle card e ridotta la spaziatura verticale al minimo con linee divisorie sottili (`1px solid color-mix(in srgb, var(--divider) 55%, transparent)`).
  - **Vista Galleria coerente su tutti gli step (`1–9`)**: unificata la resa edge-to-edge anche sui primi 4 step (`1–4`, modalità `icons`), allargando l'immagine fino ai bordi delle card quadrate e nascondendo il nome file sui primi 4 step.
  - **Separazione uniforme su tutte e 3 le viste**: applicate linee sottili `1px` coerenti su **Elenco**, **Normale** e sui bordi card della **Galleria**, con gap ridotto al minimo (`4px` su desktop, `2px` su mobile `<= 768px`).
- **`frontend/src/components/sidebar/Sidebar.vue`**, **`frontend/src/components/sidebar/FolderInfo.vue`**, **`backend/internal/web/share.go`**
  - Rimosso completamente il pulsante/banner **"Installa app"** (prompt di installazione PWA) dal menu principale / sidebar.
  - Aggiunta nella sidebar la card **Info cartella** (`FolderInfo.vue`) che mostra dimensione, data creazione, durata/scadenza del link (`expire` esposto anche su `/public/api/share/info`) e stato protezione password con icona lucchetto chiuso (`lock`) o aperto (`lock_open`).
- **`frontend/src/components/Shelf.vue`**, **`frontend/src/views/files/ListingView.vue`**, **`frontend/src/css/mobile.css`**
  - **Barra intestazione colonne (`ListingHeader`: Nome, Dimensione, Ultima modifica)**: visibile **solo** in vista **Elenco (`list`/`compact`) su Desktop** (`!getters.isMobile()`); rimossa dalle viste **Normale** e **Galleria** e nascosta su **Smartphone (`<= 768px`)**.
  - **Dettagli riga (`mobile.css`)**: su **Smartphone (`<= 768px`)** nascosti dimensione, data ultima modifica, tipo e creazione nelle viste Elenco/Normale per dare massimo respiro a nomi file e miniature; su **Desktop (`> 768px`)** mantenute tutte le colonne e i dettagli completi.
- **`frontend/src/components/ContextMenu.vue`**, **`frontend/src/components/StatusBar.vue`**, **`frontend/src/components/files/nextPrevious.vue`**, **`frontend/src/components/prompts/Prompts.vue`**, **`frontend/src/components/files/ShareInfo.vue`**, **`frontend/src/components/prompts/ShareInfo.vue`**
  - Ottimizzati contrasto titoli su miniature foto con gradiente inferiore, dimensioni touch target (`>= 40–44px`), modali `dvw`/`dvh` con tastiera virtuale aperta, safe-area inset e layout delle card informative nelle condivisioni pubbliche.

### G. Supporto Video (`ffmpeg`) & Editor Testo (`.txt`, `.yaml`, `.conf`, `Caddyfile`)
- **Docker & Config (`_docker/Dockerfile`, `start-dev.ps1`)**:
  - Verificato `_docker/Dockerfile`: include `ffmpeg` e `ffprobe` da `gtstef/ffmpeg:9.1` copiati in `/usr/local/bin/` con `FILEBROWSER_FFMPEG_PATH="/usr/local/bin/"` e sanity check in build (`ffmpeg -version`, `ffprobe -version`).
  - `start-dev.ps1` abilita `server.disablePreviews: false` e `userDefaults.preview.video: true` nella config dev generata per Go.
- **Player Video Mobile (`frontend/src/views/files/Preview.vue`, `frontend/src/views/files/plyrViewer.vue`)**:
  - Controlli touch Plyr e pulsante `.video-download-fab` (`Scarica`) posizionati sotto l'header senza sovrapposizioni.
- **Editor Testo per file con e senza estensione (`backend/internal/utils/textfile.go`, `scripts/dev-photos-server.mjs`)**:
  - Il backend Go (`IsTextFile` + `getContent`) rileva qualsiasi file testuale anche privo di estensione come **`Caddyfile`** (oltre a `.txt`, `.yaml`, `.conf`) e lo apre nell'editor Ace (`Editor.vue`) con salvataggio tramite `PUT /api/resources`.
  - In `scripts/dev-photos-server.mjs` aggiunti: rilevamento estensioni config e nomi senza estensione (`Caddyfile`, `Dockerfile`, `Makefile`, ecc.), lettura `?content=true`, salvataggio `PUT /api/resources`, streaming HTTP Range su `/api/media/stream`, proxy `/public/static/` per `plyr.svg` ed estrazione miniature JPEG dai video tramite `ffmpeg` (con fallback SVG).
- **File di test locali in `dev_test_photos/`**:
  - Aggiunti `sample_video.mp4`, `Caddyfile` e `note.txt` per test immediati di riproduzione video e modifica/salvataggio testo (cartella `dev_test_photos/` esclusa da git tramite `.gitignore`).

### H. Rifiniture UI, Navigazione Impostazioni & Versionamento Automatico
- **Ritorno dall'anteprima senza selezione residua (`frontend/src/views/Files.vue`, `frontend/src/components/files/ListingItem.vue`, `frontend/src/views/files/Preview.vue`, `frontend/src/views/bars/Default.vue`, `frontend/src/utils/listing/selectAndScroll.ts`, `frontend/src/store/types.ts`)**:
  - Chiudendo la visualizzazione a pieno schermo (`arrow_back` / `Chiudi` / Escape), `pendingHighlight` usa `select: false` per scorrere al file senza ri-selezionarlo, evitando la barra `1 selezionato` sia su mobile sia su desktop.
- **Vista di default iniziale (`frontend/src/store/state.ts`, `getters.ts`, `mutations.ts`, `backend/pkg/settings/config.go`, `storage.go`, `start-dev.ps1`, `scripts/dev-photos-server.mjs`)**:
  - Impostata la visualizzazione iniziale per nuovi utenti/browser su **Galleria al 4° step di zoom** (`viewMode: "icons"`, `gallerySize: 4`).
- **Miniature squadrate edge-to-edge in Vista Elenco (`frontend/src/composables/useListingLayout.ts`, `frontend/src/css/listing.css`, `frontend/src/components/files/Icon.vue`, `frontend/src/components/files/ListingItem.vue`)**:
  - Miniature in `compact`/`list` con angoli squadrati (`border-radius: 2px`) e dimensione pari all'altezza netta della riga fino ai bordi superiore, inferiore e sinistro.
- **Impostazioni avanzate, uscita in 1 tap & accesso diretto dal menu (`frontend/src/views/settings/Profile.vue`, `frontend/src/views/Settings.vue`, `frontend/src/components/sidebar/Settings.vue`, `frontend/src/components/sidebar/General.vue`)**:
  - Risolto il ricaricamento spurio su *"Mostra le impostazioni avanzate del profilo"* normalizzando il confronto `customTheme`.
  - Il cambio sezione in `Sidebar/Settings.vue` usa `router.replace`, e `Esci` torna direttamente alla cartella precedente in un solo tap/clic.
  - Cliccando **Menu → ingranaggio**, la sidebar resta aperta mostrando subito il menu completo delle Impostazioni.
- **Sistema di versionamento incrementale (`VERSION`, `frontend/vite.config.ts`, `frontend/src/components/sidebar/Sidebar.vue`, `_docker/Dockerfile`, `.github/workflows/docker-publish.yml`, `scripts/release.ps1`)**:
  - Il file `VERSION` nella root (partendo da `1.0.1`) alimenta sia il badge discreto **`Die v1.0.1`** in fondo alla sidebar sia il doppio tag Docker su GHCR (`:latest` e `:<VERSION>`).
- **Ottimizzazioni da test reale su NAS UGREEN DXP2800 + Google Pixel 7**:
  - **Sidebar mobile compatta & rimozione banner update (`Sidebar.vue`, `General.vue`, `Links.vue`, `FolderInfo.vue`)**: rimosso completamente il banner `"An update is available!"`; compattati i pannelli superiori della sidebar mobile in 2 righe strette così i volumi (`Volume 1`, `Volume 2`, `Volume 3`) hanno ampio spazio verticale scorribile su Pixel 7 (`412×760`).
  - **Disattivazione miniature cartelle e testo (`Icon.vue`, `ListingItem.vue`, `backend/pkg/settings/config.go`)**: le cartelle mostrano sempre l'icona cartella pulita (senza foto di anteprima), e i file di testo (`.txt`, `Caddyfile`, ecc.) mostrano la normale icona file; miniature attive per foto e video (con badge Play).
  - **Pulsante Condividi su mobile (`Default.vue`)**: ripristinato il pulsante **Condividi (`share`)** nella barra superiore di selezione mobile accanto a *Seleziona tutto*, *Info* e *Scarica* quando è selezionato 1 elemento (cartella o file), aprendo il modale completo di condivisione.
  - **Titoli cartelle in Vista Galleria & Fix Home/Indietro Android (`ListingItem.vue`, `listing.css`, `Files.vue`, `Links.vue`)**: ripristinata la visibilità del titolo sulle cartelle in tutti gli step della Vista Galleria (`1–9`); sostituito `router.push` con `router.replace` + `encodeURIComponent` nel redirect di `/files/` e corretta `goHome()` per evitare loop su `history.back()` con sorgenti contenenti spazi (`Volume 1`).
  - **Tasto menu Desktop con sidebar pinnata (`Default.vue`)**: rimosso `cursor: not-allowed` sul tasto menu quando la sidebar è fissata; cliccarlo toglie il pin (`stickySidebar: false`) e chiude/apre normalmente la sidebar.
  - **Attribuzione Apache 2.0 (`README.md`)**: aggiunto in cima al `README.md` il riquadro di attribuzione a `gtsteffaniak/filebrowser` sotto licenza Apache 2.0.

### I. Fix Definitivi da Test Reale su NAS UGREEN DXP2800 + Pixel 7 (HTTPS Share, Scroll Mobile, Nav 2 Righe, Home Volumi, Rimozione Tools/Info, Tabelle Responsive & Spazio Volumi)
- **Condivisione HTTPS dietro Reverse Proxy (`frontend/src/utils/url.js`, `frontend/src/api/share.js`, `frontend/src/components/prompts/Share.vue`, `frontend/src/components/prompts/ShareInfo.vue`, `frontend/src/views/settings/Shares.vue`, `backend/internal/web/proxy.go`, `backend/internal/database/share/frontend.go`)**:
  - Aggiunta `normalizeShareUrl()` sul frontend: tutti i link di condivisione (`shareURL`, `downloadURL`, QR code, copia negli appunti e gestione condivisioni) vengono sempre ricostruiti su `window.location.origin` mantenendo `https://`, dominio e porta (`:10443`), funzionando anche in incognito.
  - Lato backend Go: supportati header `X-Forwarded-Proto` multi-valore (`firstForwardedValue`), fallback HTTPS su `Origin`/`Referer` con stesso host in `shareURLParams`, e normalizzazione dello slash finale su `http.externalUrl` in `PublicShareURL`.
- **Fix Foto Mancanti & Spazio Vuoto su Mobile (`frontend/src/css/mobile.css`, `frontend/src/composables/useListingVirtualization.ts`, `frontend/src/views/files/ListingView.vue`)**:
  - Sostituito `overflow-x: hidden` (che in CSS forza `overflow-y: auto` creando un secondo scroll container che bloccava `#main`) con `overflow-x: clip` e `.listing-view-root { height: auto !important; min-height: 100%; }`.
  - Aggiunta l'opzione `disabled: () => getters.isMobile()` in `useListingVirtualization`: su smartphone tutti gli elementi della cartella (es. 150+ foto) vengono renderizzati senza finestre virtualizzate né buchi vuoti, mantenendo il lazy-loading delle miniature via `IntersectionObserver`.
- **Barra di Navigazione a 2 Righe, Tasto Aggiorna & Breadcrumb Compatto (`frontend/src/components/files/Breadcrumbs.vue`, `frontend/src/components/Shelf.vue`, `frontend/src/views/bars/Default.vue`)**:
  - **Riga superiore**: pulsanti **Indietro (`arrow_back`)**, **Home (`home`)** e **Aggiorna (`refresh`)** (svuota cache elenco/metadati/immagini e ricarica subito la cartella o l'elenco volumi). Posizionata sotto `header.flexbar` (`top: var(--header-height); z-index: 2`) senza alcuna sovrapposizione con la barra di selezione multipla (`z-index: 5`).
  - **Riga inferiore**: percorso breadcrumb compatto su una sola riga scorrevole; i nomi di cartelle lunghi o multi-parola mostrano solo la prima parola seguita da `...` (es. `Fotocamera...`, `Vacanze...`), preservando i nomi brevi dei volumi (`Volume 1`).
- **Schermata Iniziale Home con Elenco Volumi & Azzeramento Selezione (`frontend/src/views/Files.vue`, `frontend/src/views/files/ListingView.vue`, `frontend/src/components/sidebar/Links.vue`, `frontend/src/router/index.ts`, `frontend/src/store/types.ts`)**:
  - `/files/` (apertura iniziale e click su **Home**) mostra direttamente tutte le sorgenti/volumi configurati (`Volume 1`, `Volume 2`, `Volume 3`) come card/cartelle cliccabili con barra spazio disco, invece di reindirizzare dentro `Volume 1`.
  - Azzeramento automatico della selezione (`resetSelected()` + `setMultiple(false)`) ad ogni cambio rotta/cartella, sul click di **Indietro**/**Home**/**Aggiorna** e in `pendingHighlight` (`select: false`), eliminando le selezioni residue all'uscita dalle cartelle.
- **Rimozione Popup Info Volumi & Sezione Tools (`frontend/src/components/sidebar/Links.vue`, `SidebarLinksEditor.vue`, `frontend/src/router/index.ts`, `frontend/src/components/settings/ActivityViewerButton.vue`, `Search.vue`, `ContextMenu.vue`, `Shelf.vue`, `backend/internal/usersidebar/links.go`)**:
  - Rimossa completamente l'icona `(i)` e il relativo popup `IndexInfo` accanto ai volumi nella sidebar.
  - Rimossa completamente la voce **Tools** da sidebar, editor link, menu contestuale, ricerca avanzata, pulsanti Activity Viewer e rotte Vue Router (`/tools/*` reindirizza a `/files/`), escludendo anche i relativi chunk pesanti dal bundle di produzione.
- **Tabelle Impostazioni Responsive su Mobile (`frontend/src/components/settings/Table.vue`, `frontend/src/views/Settings.vue`)**:
  - Su viewport `<= 768px` le tabelle in `Share management`, `API tokens` e nelle altre sezioni Impostazioni si impilano automaticamente in card leggibili con `data-label` e pulsanti azione raggruppati senza alcun overflow orizzontale (`412×760`), mantenendo inalterata la tabella su Desktop.
- **Fix Calcolo Spazio Dischi Volumi (`backend/internal/adapters/fs/fileutils/partition_aggregate_mountinfo.go`, `frontend/src/components/sidebar/Links.vue`, `frontend/src/views/files/ListingView.vue`)**:
  - Esclusi lato backend i filesystem virtuali/stacked Docker (`overlay`, `overlayfs`, `proc`, `sysfs`, `cgroup*`, `nsfs`, `autofs`, `squashfs`, ecc.) dall'aggregazione mountinfo (che sommavano più volte il disco da 1 TB di `/volume1` tramite i mount `overlay2` fino a `7.3 TB`).
  - Lato frontend `Links.vue` e la vista Home Volumi usano prioritariamente `totalRoot` / `usedAltRoot` (statfs del singolo disco fisico del volume) così `Volume 1` riporta correttamente `1 TB`.

### J. Rifiniture Toast Selezione Multipla, Z-Index Modali & Cerchio Selezione in Vista Elenco
- **Auto-chiusura & Gerarchia Z-Index Modali vs Notifiche/Toast (`frontend/src/notify/message.js`, `frontend/src/store/mutations.ts`, `frontend/src/views/bars/Default.vue`, `frontend/src/components/prompts/Prompts.vue`)**:
  - Corretto `isMultipleSelection` in `showPopup` (default `false`, impostato a `true` solo in `showMultipleSelection()`) e aggiunta l'opzione `hideMultipleSelection(keepMultiple = true)` che rimuove subito la pillola `"Multiple selection enabled"` senza azzerare `state.multiple`.
  - Alla pressione delle azioni nella barra di selezione (`Condividi`, `Info`, `Scarica`, `Rinomina`, `Copia`, `Sposta`, `Elimina`) e all'apertura di qualsiasi modale/prompt (`mutations.showPrompt`), il banner di selezione multipla viene nascosto immediatamente.
  - Alzato lo `z-index` dei modali `.floating-window` (`200 + index`) sopra `#notifications-container` (`20`) e `.toast-container` (`30`), mantenendo `overlay-prompt` (`999`), `ContextMenu` (`1000`) e `ExpandDropdown` (`1000`) sopra ai modali.
- **Pillola Compatta Sopra la Barra Inferiore (`frontend/src/components/Notifications.vue`, `frontend/src/components/Toast.vue`)**:
  - Ridotta la notifica `.notification-item--multiple` a una pillola compatta (`padding: 0.28em 0.68em 0.28em 0.48em`, `border-radius: 999px`, `font-size: 0.78em`, altezza `~26px`).
  - Spostati `#notifications-container` e `.toast-container` sopra la barra inferiore con `bottom: calc(var(--footer-height, 42px) + 12px + var(--safe-area-bottom, 0px))` per non coprire mai lo slider Zoom.
- **Cerchio Selezione Perfetto in Vista Elenco ai Bassi Zoom (`frontend/src/css/mobile.css`, `frontend/src/components/files/ListingItem.vue`)**:
  - Corretto il selettore `.compact .listing-item div:first-of-type { width: unset !important; }` in `.compact .listing-item > div:not(.item-select-checkbox):first-of-type` (che schiacciava orizzontalmente `.item-select-checkbox` quando `gallerySize <= 3`).
  - Impostate dimensioni fisse quadrate (`18×18px` in `list`/`compact`, `22×22px` nelle altre viste, `aspect-ratio: 1 / 1`, `flex: 0 0 ...`) su `.item-select-checkbox`.
- **Modali Compatti & Pulsante Chiusura Neutro (`frontend/src/components/prompts/Prompts.vue`, `frontend/src/components/prompts/Share.vue`)**:
  - Ridotte dimensioni massime e spaziature interne dei modali `.floating-window` (`max-width: 34em; max-height: 76dvh` su desktop; `width: min(92vw, 370px); max-height: 78dvh` su mobile `<= 768px`) con padding, font e margini compatti nel form **Condividi** (`Share.vue`).
  - Sostituito il cerchio rosso (`#c62828`) del pulsante `.prompt-close` con uno stile neutro coerente con il tema chiaro/scuro (`background: rgb(128 128 128 / 16%)`, `color: var(--textPrimary)`, hover `rgb(128 128 128 / 28%)`).

### K. Footer Sidebar (`DieFork v${version}`), Menu Azioni Selezione Mobile (`⋮`) & Pulizia `+ Azioni file`
- **Footer Sidebar (`VERSION`, `frontend/vite.config.ts`, `frontend/src/components/sidebar/Sidebar.vue`)**:
  - Aggiornato `VERSION` a `1.0.2` e iniettata automaticamente la costante `__APP_VERSION__` da `APP_VERSION` / `VERSION` (con pulizia BOM UTF-8) in `vite.config.ts`, così `Sidebar.vue` mostra dinamicamente **`DieFork v${version}`** senza valori fissi hardcoded mantenendo `FileBrowser Quantum`.
  - Collegato il link **Aiuto** direttamente a `https://github.com/diego81-art/filebrowser-die` (`target="_blank"`) e rimosso il testo residuo `()` generato da `externalLinks` quando `CommitSHA` è vuoto.
- **Azioni Mobile su Elementi Selezionati (`frontend/src/views/bars/Default.vue`)**:
  - Aggiunto il pulsante **`⋮` (`more_vert`)** nella barra superiore di selezione multipla su mobile accanto a *Condividi*: apre il bottom-sheet `.mobile-actions-sheet` con **Rinomina** (1 elemento), **Copia**, **Sposta** ed **Elimina** (in rosso di pericolo), collegati ai rispettivi modali esistenti.
- **Pulizia `+ Azioni file` su Mobile (`frontend/src/components/ContextMenu.vue`, `frontend/src/components/sidebar/General.vue`)**:
  - Nascosto `+ Azioni file` nella schermata Home Volumi (`/files/`) e nascoste su mobile nel pannello `+ Azioni file` le voci amministrative `Quota di archiviazione` e `Regole di accesso`, lasciando esclusivamente **Nuova cartella**, **Nuovo file**, **Carica**, **Condividi** e **Selezione multipla**.

### L. Rimozione Riquadri Grigi su Pulsanti Icona e Righe Statiche
- **Pulsanti Icona Puliti (`frontend/src/css/base.css`, `frontend/src/css/styles.css`)**:
  - Impostato `-webkit-tap-highlight-color: transparent` su `*` e `.action` per eliminare il flash rettangolare al tocco su mobile.
  - Rimossi `button:hover` e `.action:hover` dalla regola globale `box-shadow: inset 0 -3em 3em var(--hoverOverlay)` e rimosso `background-color: var(--action-hover-background, rgb(0 0 0 / 12%))` da `.action:not(:disabled):hover`, mantenendo sfondo e ombra trasparenti su `:hover`, `:active`, `:focus` e `:focus-visible` con un leggero feedback di opacità (`0.72`).
- **Righe Statiche Tabelle (`frontend/src/components/settings/Table.vue`)**:
  - Limitato `tr:hover td { background-color: var(--hoverOverlay); }` alle sole righe cliccabili (`.settings-table__row--clickable`), eliminando lo sfondo grigio al passaggio/tocco su *Hash* e *Scadenza* nel modale **Condividi**.

---

## 2. Stato Verifiche e Build

- **Frontend Lint (`npx biome lint` sui file modificati)**: superato con **0 errori e 0 warning**.
- **Frontend TypeScript (`npm run typecheck`)**: superato senza errori.
- **Frontend Icon Subset (`npm run icons:sync` & `npm run icons:check`)**: aggiornato e verificato (`185` icone core, inclusa `refresh`).
- **Frontend Production Build (`npm run build`)**: compilato con successo tramite Vite (`dist/`), senza i chunk Tools.
- **Frontend Unit Tests (`npm run test`)**: `99` file di test, `747` test superati con Vitest (inclusi i nuovi test su `normalizeShareUrl` HTTPS).
- **Verifica Visiva Browser (`Pixel 7 412×760` e `Desktop 1280×800`)**: verificati Home Volumi, spazio `Volume 1` (`1.0 TB`), assenza `(i)` e `Tools`, scroll completo su cartella da `150` foto senza buchi vuoti, barra 2 righe + breadcrumb compatto (`Volume 1 › Fotocamera... › Vacanze...`), zero selezioni residue su Indietro/Home, zero sovrapposizioni con barra selezione multipla, card responsive senza overflow in `Share management` e `API tokens`, cerchi `18×18px` perfetti in Vista Elenco al livello zoom minimo `1`, pillola `"Selezione multipla abilitata"` (`25.75px` alta) posizionata `18.64px` sopra `#status-bar` / slider Zoom, e scomparsa immediata della pillola all'apertura del modale **Condividi** (`z-index: 200` > `30`/`20`).
- **Script Dev Locale (`start-dev.ps1` & `scripts/dev-photos-server.mjs`)**: verificata sintassi Node (`node --check`), aggiornato dev server con 3 volumi simulati (`Volume 1`/`2`/`3`), cartella da 150 foto e endpoint mock token/condivisioni.
- **Backend Go & Docker (`_docker/Dockerfile`)**: verificato `_docker/Dockerfile` multi-stage (`ffmpeg` + `golang:alpine` + `node:slim` + `alpine:latest` con `USER filebrowser` UID 1000, porta `80`). *(Nota: in questo ambiente Windows locale non sono installati `go` né `docker`; la compilazione completa backend + frontend avviene automaticamente eseguendo `docker build` sull'host Docker o sul NAS).*

---

## 3. Comandi per Test Locale, Build Docker e Backup `.tar` (NAS UGREEN)

### Avvio completo locale su `dev_test_photos` (consigliato per test su PC e smartphone in LAN)
Dalla root del repository (`D:\AI\Progetti\File_Browser_Die`):
```powershell
.\start-dev.ps1
```
Lo script avvia **Vite (`--host` sulla porta `5173`)** e il **backend sulla porta `8080`** puntato a `D:\AI\Progetti\File_Browser_Die\dev_test_photos` con accesso diretto (`noauth`, nessun login complesso). Se `go` è installato usa il backend Go in dev mode (`dev_config.yaml` generato dinamicamente); in alternativa avvia automaticamente `scripts/dev-photos-server.mjs` (Node) con HMR Vite integrato su `http://localhost:8080` e `http://<IP-LAN>:8080`.

### Solo frontend Vite (senza backend)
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

### Deploy automatico tramite GitHub Container Registry (GHCR) e Versionamento
Il workflow `.github/workflows/docker-publish.yml` legge la versione dal file `VERSION` nella root (es. `1.0.1`) e pubblica automaticamente su GHCR l'immagine `linux/amd64` con **entrambi** i tag:
- `ghcr.io/diego81-art/filebrowser-die:latest`
- `ghcr.io/diego81-art/filebrowser-die:<VERSION>` (es. `:1.0.1`)

Per rilasciare una nuova versione incrementando automaticamente `VERSION` (`X.Y.Z` → `X.Y.(Z+1)`), eseguire commit e push su GitHub:
```powershell
.\scripts\release.ps1 -Message "descrizione rilascio"
```

Per scaricare ed eseguire l'immagine direttamente dal NAS UGREEN:
```bash
docker pull ghcr.io/diego81-art/filebrowser-die:latest
```

---

## 4. Configurazione Produzione su NAS UGREEN DXP2800

- **Accesso SSH (chiave senza password):** `ssh -p 922 Diego_NAS@192.168.178.173`
- **Directory configurazione e database:** `/volume1/docker/filebrowser-die` (proprietario `1000:100`, contiene `config.yaml`, `database.sqlite`, `docker-compose.yml`)
- **Container Docker:** `filebrowser-die` (`ghcr.io/diego81-art/filebrowser-die:latest`, utente `1000:100`)
- **Porta locale NAS:** `8086` (`8086:80`)
- **Volumi montati:**
  - `/volume1/docker/filebrowser-die:/home/filebrowser/data`
  - `/volume1:/srv/Volume1`
  - `/volume2:/srv/Volume2`
  - `/volume3:/srv/Volume3`
- **URL pubblico (via Caddy):** `https://file.dienas.duckdns.org:10443`

### Aggiornamento rapido su NAS
```bash
ssh -p 922 Diego_NAS@192.168.178.173 "cd /volume1/docker/filebrowser-die && docker compose pull && docker compose up -d"
```

### Controllo log in tempo reale
```bash
ssh -p 922 Diego_NAS@192.168.178.173 "docker logs -f --tail 50 filebrowser-die"
```
