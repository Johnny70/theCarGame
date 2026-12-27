# Motorljuden

Ljuden i `public/audio/engine/` är simulerade med
[Engine Simulator](https://github.com/ange-yaghi/engine-sim) av AngeTheGreat (MIT).

`render.cpp`, `CMakeLists.txt` och `make-tree.sh` kommer från
[tesla-pi](https://github.com/elwinchia/tesla-pi) (BSD 3-Clause, se `LICENSE-tesla-pi`),
anpassade för GCC på Linux.

## Rendera om

    sudo apt install cmake g++ flex bison libfl-dev libboost-filesystem-dev
    sh tools/engine-audio/build.sh

Allt byggs i `.work/` (cirka 1,5 GB, inte incheckat). `v10.mr` väljer exempelmotorn
LFA V10 (Supersport). `flat12.mr` är F1-bilarnas motor, byggd på exemplet 412 T2;
spelet skruvar upp och blandar slingorna enligt `ROAR` i `src/config.ts`.
