#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Downloads the CC0 GLB models used by Harat Syria into ./assets/ (skips files already there)."""
import io, os, sys, urllib.request

QC = 'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/'
PC = 'https://raw.githubusercontent.com/Papyszoo/CC0-Public-Domain-Models/main/packs/quaternius-cars/models/'
OS = 'https://raw.githubusercontent.com/OStarsO/ursina-shooter/main/models/'

FILES = {
    # Quaternius Ultimate Modular Men (CC0) — playable character + bots
    'char_casual.glb': QC + 'modular_men/Casual.glb',
    'char_swat.glb':   QC + 'modular_men/Swat.glb',
    'char_worker.glb': QC + 'modular_men/Worker.glb',
    # Quaternius Cars Pack (CC0)
    'car_taxi.glb':  PC + 'taxi/taxi.glb',
    'car_sedan.glb': PC + 'normal_car1/normal_car1.glb',
    'car_suv.glb':   PC + 'suv/suv.glb',
    # Quaternius Ultimate Nature Pack (CC0)
    'tree_palm.glb':  QC + 'nature_pack/PalmTree_2.glb',
    'tree_pine.glb':  QC + 'nature_pack/PineTree_1.glb',
    'tree_olive.glb': QC + 'nature_pack/CommonTree_1.glb',
    'rock_a.glb': QC + 'nature_pack/Rock_1.glb',
    'rock_b.glb': QC + 'nature_pack/Rock_3.glb',
    'rock_c.glb': QC + 'nature_pack/Rock_5.glb',
    # Quaternius Ships Pack (CC0)
    'ship_cruise.glb': QC + 'ships_pack/CruiseShip.glb',
    'ship_sail.glb':   QC + 'ships_pack/Sail_ship.glb',
    'ship_boat.glb':   QC + 'ships_pack/Boat.glb',
    # Quaternius Ultimate Guns Pack (CC0) — public mirror (same pack)
    'gun_akm.glb':    OS + 'ak47_rifle.glb',
    'gun_awm.glb':    OS + 'awm_sniper.glb',
    'gun_pistol.glb': OS + 'deagle_pistol.glb',
    'gun_usp.glb':    OS + 'usp_pistol.glb',
}

def main():
    out_dir = os.path.join(os.getcwd(), 'assets')
    os.makedirs(out_dir, exist_ok=True)
    missing = []
    for name, url in FILES.items():
        dst = os.path.join(out_dir, name)
        if os.path.exists(dst) and os.path.getsize(dst) > 200:
            print('have', name, os.path.getsize(dst))
            continue
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'harat-syria-assets/1.0'})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            with io.open(dst, 'wb') as f:
                f.write(data)
            print('got ', name, len(data))
        except Exception as e:
            missing.append((name, str(e)))
            print('FAIL', name, e)
    print('missing:', missing)

if __name__ == '__main__':
    main()
