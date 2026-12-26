# Motorljuden

Ljuden i `public/audio/engine/` är simulerade med
[Engine Simulator](https://github.com/ange-yaghi/engine-sim) av AngeTheGreat (MIT).

`render.cpp`, `CMakeLists.txt` och `make-tree.sh` kommer från
[tesla-pi](https://github.com/elwinchia/tesla-pi) (BSD 3-Clause, se `LICENSE-tesla-pi`),
anpassade för GCC på Linux.

## Rendera om

    sudo apt install cmake g++ flex bison libfl-dev libboost-filesystem-dev
    sh tools/engine-audio/build.sh

Allt byggs i `.work/` (cirka 1,5 GB, inte incheckat). Motorvalet styrs av `v10.mr`
och `v8.mr`. Byter du motor, uppdatera tomgångsvarvtalet i `ENGINE_SOUNDS` i
`src/config.ts` med det värde skriptet skriver ut.
