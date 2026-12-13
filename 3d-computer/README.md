# Nexus Book — 3D noutbuk saýty

React + Vite bilen döredilen türkmençe interaktiw konsept saýt.

## Işletmek

```sh
npm install
npm run dev
```

Terminalda görkezilen ýerli salgyny brauzerde açyň.

## Önümçilik build-i

```sh
npm run build
npm run preview
```

## Mümkinçilikler

- CSS 3D arkaly döredilen MacBook stilindäki noutbuk: süýşürip ýa-da düwmeler bilen aýlamak.
- Noutbugyň gapagyny açmak / ýapmak we başlangyç görnüşe dolanmak.
- Silver, Space Black we Midnight konseptleriniň reňklerini we sazlamalaryny saýlamak.
- Saýlanan sazlamany TXT faýly hökmünde ýüklemek.
- CPU, RAM, GPU we SSD barada interaktiw düşündirişler.
- Mobil menýu, klawiatura fokuslary we az hereket sazlamasyny goldamak.

Konfigurasiýalar diňe görkezme üçindir; bu saýt söwda ýa-da sargyt ulgamy däl.
3D şekil ýerli CSS bilen döredilýär, daşarky model faýllary gerek däl.
Google Fonts elýeterli bolmasa, ulgamdaky Arial şrifti ulanylýar.

## Animasiýalar

- Baş sahypada noutbugyň açylyşy we yzygiderli tekst girişleri.
- Sahypa süýşürilende üç tapgyrly, ýapyşyk 3D tanyşdyrylyş.
- Görünýän bölümleriň ýuwaş-ýuwaşdan peýda bolmagy.
- Model we maglumat saýlawlarynda geçişler, ekran fonunyň hereketi.
- Ýokarky menýudaky duruzmak düwmesi ähli hereketleri duruzýar.
- `prefers-reduced-motion` açyk bolsa animasiýalar awtomatik öçýär.

Scroll animasiýasy `requestAnimationFrame` bilen çäklendirilýär. Listener-ler we observer-ler komponent aýrylanda arassalanýar.
