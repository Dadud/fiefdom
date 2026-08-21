"""
Parametric buildings, modelled against the reference screenshots.

Each builder returns (object, footprint_tiles). The tile origin is world (0,0,0)
and the building occupies +X / +Y from there, so the game can place it by its
north-west tile corner.

Sizes come straight off the reference: the keep in Central_Building.png is a
squat 3x3 block roughly two tiles tall with a crenellated wall-walk and a
projecting door surround; the industry buildings are low, wide and timber.
"""

from __future__ import annotations
import math

import bpy

import geom
import materials as M


def keep():
    """The lord's keep: 3x3, stone, battlemented, banner on the corner."""
    stone = M.castle_stone()
    dark = M.iron()
    banner = M.cloth(colour=(0.60, 0.09, 0.10))
    timber = M.timber(dark=True)

    w = d = 3.0
    body_h = 1.85
    parts = []

    # slightly battered base course reads as weight
    parts.append(geom.box("keep_plinth", (-0.06, -0.06, 0.0), (w + 0.12, d + 0.12, 0.16), stone))
    parts.append(geom.box("keep_body", (0.0, 0.0, 0.14), (w, d, body_h), stone))

    # wall-walk parapet
    parts += geom.crenellate("keep_cren", (0.0, 0.0), w, d, stone,
                             merlon=0.30, gap=0.24, height=0.30, thickness=0.16,
                             z=body_h + 0.14)

    # projecting door surround on the -Y face
    parts.append(geom.box("keep_porch", (0.85, -0.30, 0.14), (1.30, 0.32, 1.05), stone))
    parts.append(geom.arch_doorway("keep_door", (1.05, -0.36, 0.14), 0.62, 0.95, 0.10, dark))

    # arrow slits
    for (sx, sy, rot) in ((0.55, -0.02, 0.0), (2.30, -0.02, 0.0),
                          (-0.02, 1.10, math.pi / 2), (-0.02, 2.05, math.pi / 2)):
        parts.append(geom.box("keep_slit", (sx, sy, 0.95), (0.10, 0.06, 0.34), dark, rot_z=rot))

    # flagstone deck inside the parapet, so the roof is not a blank plane in the
    # rotations that look down onto it
    deck = M.flagstone("KeepDeck")
    parts.append(geom.box("keep_deck", (0.16, 0.16, body_h + 0.14),
                          (w - 0.32, d - 0.32, 0.035), deck))

    # banner pole at the +X/-Y corner -- tall enough to break the silhouette
    parts.append(geom.box("keep_pole", (2.84, 0.10, body_h + 0.14), (0.07, 0.07, 1.35), timber))
    parts.append(geom.box("keep_banner", (2.50, 0.12, body_h + 0.78), (0.36, 0.025, 0.62), banner))

    return geom.join(parts, "keep"), (3, 3)


def hovel():
    """Peasant housing: 2x2, daub walls, heavy thatch, lopsided on purpose."""
    wall = M.plaster(tint=(0.80, 0.73, 0.60))
    roof = M.thatch()
    timber = M.timber(dark=True)
    dark = M.iron()

    parts = []
    parts.append(geom.box("hovel_body", (0.18, 0.20, 0.0), (1.62, 1.44, 0.74), wall))
    parts.append(geom.gable("hovel_roof", (0.18, 0.20, 0.74), (1.62, 1.44, 0.62),
                            roof, overhang=0.16))
    parts.append(geom.arch_doorway("hovel_door", (0.78, 0.14, 0.0), 0.40, 0.56, 0.08, dark))

    # corner posts
    for (px, py) in ((0.14, 0.16), (1.76, 0.16), (0.14, 1.60), (1.76, 1.60)):
        parts.append(geom.box("hovel_post", (px, py, 0.0), (0.09, 0.09, 0.78), timber))

    return geom.join(parts, "hovel"), (2, 2)


def woodcutter():
    """Woodcutter's hut: 2x2 open-fronted timber shed with a log pile."""
    timber_l = M.timber()
    timber_d = M.timber(dark=True)
    roof = M.thatch()
    wall = M.plaster(tint=(0.74, 0.67, 0.55))

    parts = []
    parts.append(geom.box("wc_back", (0.20, 1.10, 0.0), (1.55, 0.16, 0.92), wall))
    parts.append(geom.box("wc_side_l", (0.20, 0.30, 0.0), (0.14, 0.82, 0.80), wall))
    parts.append(geom.box("wc_side_r", (1.61, 0.30, 0.0), (0.14, 0.82, 0.80), wall))
    parts.append(geom.gable("wc_roof", (0.14, 0.22, 0.86), (1.68, 1.12, 0.46),
                            roof, overhang=0.18))

    # front posts holding the roof over the open working side
    parts.append(geom.box("wc_post_l", (0.24, 0.26, 0.0), (0.10, 0.10, 0.88), timber_d))
    parts.append(geom.box("wc_post_r", (1.66, 0.26, 0.0), (0.10, 0.10, 0.88), timber_d))

    # sawn logs stacked beside the hut
    for row in range(3):
        for col in range(3 - row):
            x = 0.30 + col * 0.20 + row * 0.10
            z = row * 0.17
            parts.append(geom.cylinder(f"wc_log_{row}_{col}", (x, 0.52, z + 0.09),
                                       0.085, 0.72, timber_l, segments=10))
    # rotate the log pile to lie along +Y
    for o in parts[-6:]:
        o.rotation_euler = (math.pi / 2.0, 0.0, 0.0)

    # chopping block
    parts.append(geom.cylinder("wc_block", (1.45, 0.55, 0.0), 0.16, 0.26, timber_l, segments=12))
    return geom.join(parts, "woodcutter"), (2, 2)


def stockpile():
    """3x3 flagged platform with goods stacked on it."""
    flag = M.castle_stone()
    timber_l = M.timber()
    iron = M.iron()

    parts = []
    parts.append(geom.box("sp_deck", (0.0, 0.0, 0.0), (3.0, 3.0, 0.10), flag))

    # stacked planks
    for i in range(4):
        parts.append(geom.box(f"sp_plank_{i}", (0.25, 0.30, 0.10 + i * 0.075),
                              (1.05, 0.62, 0.07), timber_l))
    # stone blocks
    for i, (bx, by) in enumerate(((1.75, 0.35), (2.30, 0.35), (1.75, 0.92))):
        parts.append(geom.box(f"sp_stone_{i}", (bx, by, 0.10), (0.48, 0.48, 0.34), flag))
    # iron bars
    for i in range(3):
        parts.append(geom.box(f"sp_iron_{i}", (0.35, 1.85 + i * 0.16, 0.10),
                              (0.90, 0.13, 0.11), iron))
    return geom.join(parts, "stockpile"), (3, 3)


def quarry_rock():
    """Scatter prop: a rubble outcrop, 1x1."""
    stone = M.rough_stone()
    parts = [
        geom.box("rock_a", (0.18, 0.20, 0.0), (0.46, 0.40, 0.30), stone, rot_z=0.4),
        geom.box("rock_b", (0.44, 0.36, 0.0), (0.34, 0.32, 0.22), stone, rot_z=-0.7),
        geom.box("rock_c", (0.30, 0.52, 0.0), (0.26, 0.24, 0.16), stone, rot_z=1.1),
    ]
    return geom.join(parts, "rock"), (1, 1)


REGISTRY = {
    "keep": keep,
    "hovel": hovel,
    "woodcutter": woodcutter,
    "stockpile": stockpile,
    "rock": quarry_rock,
}


# ---------------------------------------------------------------------------
# M1 economy buildings
#
# Modelled against the labelled reference sheets: industry buildings are low,
# wide and timber-framed; food buildings are stone-walled with tiled or thatched
# roofs. Nothing here is taller than about 1.5 tiles except the mill, which
# earns its height by being the one silhouette you can pick out at a glance.
# ---------------------------------------------------------------------------

def _ox(name_prefix, origin, mat_hide, mat_dark, rot_z=0.0):
    """A draught ox. Crude, but at 60px the silhouette is all that survives."""
    ox, oy = origin
    parts = [
        geom.box(f"{name_prefix}_body", (ox, oy, 0.20), (0.62, 0.28, 0.26), mat_hide, rot_z=rot_z),
        geom.box(f"{name_prefix}_head", (ox + 0.58, oy + 0.04, 0.24), (0.20, 0.20, 0.18), mat_hide, rot_z=rot_z),
    ]
    for i, (lx, ly) in enumerate(((0.06, 0.03), (0.06, 0.22), (0.48, 0.03), (0.48, 0.22))):
        parts.append(geom.box(f"{name_prefix}_leg{i}", (ox + lx, oy + ly, 0.0),
                              (0.06, 0.06, 0.22), mat_dark, rot_z=rot_z))
    return parts


def quarry():
    """Stone quarry: a cut face, dressed blocks and a timber shear-legs hoist."""
    stone = M.castle_stone()
    rough = M.rough_stone()
    timber = M.timber(dark=True)
    rope = M.cloth("QuarryRope", colour=(0.44, 0.38, 0.26))

    parts = []
    # The worked face, broken into stepped chunks. A single tall box read as a
    # slab of marble rather than a cut hillside.
    for i, (bx, by, bw, bd, bh, rz) in enumerate((
        (0.00, 2.20, 1.30, 0.80, 0.62, 0.05),
        (1.15, 2.35, 1.10, 0.65, 0.48, -0.08),
        (2.05, 2.15, 0.95, 0.85, 0.70, 0.11),
        (0.45, 1.75, 0.85, 0.45, 0.30, -0.04),
        (1.70, 1.80, 0.80, 0.40, 0.24, 0.07),
    )):
        parts.append(geom.box(f"q_face_{i}", (bx, by, 0.0), (bw, bd, bh), rough, rot_z=rz))

    # shear legs over the cut
    for sx in (0.55, 2.25):
        parts.append(geom.box(f"q_leg_{sx}", (sx, 0.85, 0.0), (0.10, 0.10, 1.35), timber))
    parts.append(geom.box("q_beam", (0.50, 0.85, 1.30), (1.90, 0.11, 0.11), timber))
    parts.append(geom.box("q_rope", (1.40, 0.89, 0.72), (0.035, 0.035, 0.60), rope))

    # dressed blocks waiting to be hauled
    for i, (bx, by, bz) in enumerate(((0.30, 0.30, 0.0), (0.86, 0.30, 0.0),
                                      (0.30, 0.30, 0.34), (1.95, 0.45, 0.0))):
        parts.append(geom.box(f"q_block_{i}", (bx, by, bz), (0.52, 0.46, 0.32), stone))
    return geom.join(parts, "quarry"), (3, 3)


def ox_tether():
    """Ox and sledge: the stone haulier. 2x2."""
    hide = M.plaster("OxHide", tint=(0.42, 0.30, 0.20))
    dark = M.timber(dark=True)
    timber = M.timber()
    stone = M.castle_stone()

    parts = [geom.box("ot_post", (1.55, 0.90, 0.0), (0.10, 0.10, 0.70), dark)]
    parts += _ox("ot_ox", (0.55, 0.80), hide, dark)
    # sledge with a block on it
    parts.append(geom.box("ot_sledge", (0.20, 0.70, 0.0), (0.62, 0.50, 0.09), timber))
    parts.append(geom.box("ot_load", (0.28, 0.76, 0.09), (0.46, 0.38, 0.28), stone))
    return geom.join(parts, "ox_tether"), (2, 2)


def iron_mine():
    """Iron mine: timber headframe over the adit, ore heaped beside it."""
    timber = M.timber(dark=True)
    plank = M.timber()
    rough = M.rough_stone()
    ore = M.iron()

    parts = []
    parts.append(geom.box("im_platform", (0.15, 0.15, 0.0), (2.70, 2.70, 0.10), plank))
    parts.append(geom.box("im_mouth", (0.95, 1.85, 0.10), (1.10, 0.85, 0.70), rough))
    parts.append(geom.arch_doorway("im_adit", (1.15, 1.78, 0.10), 0.62, 0.60, 0.10,
                                   M.timber(dark=True)))

    # A-frame headgear
    for sx in (0.80, 2.10):
        for sy in (1.20, 1.72):
            parts.append(geom.box(f"im_leg_{sx}_{sy}", (sx, sy, 0.10), (0.09, 0.09, 1.05), timber))
    parts.append(geom.box("im_head", (0.75, 1.15, 1.12), (1.42, 0.63, 0.10), timber))

    # ore heaps
    for i, (bx, by) in enumerate(((0.40, 0.45), (0.85, 0.35), (0.45, 0.90))):
        parts.append(geom.box(f"im_ore_{i}", (bx, by, 0.10), (0.34, 0.30, 0.20), ore,
                              rot_z=0.4 * i))
    return geom.join(parts, "iron_mine"), (3, 3)


def pitch_rig():
    """Pitch rig: duckboards over the tar seep, with a collecting pot."""
    plank = M.timber()
    dark = M.timber(dark=True)
    tar, nt, bsdf = M._new("Tar")
    M._set(bsdf, "Base Color", (0.05, 0.045, 0.04, 1.0))
    M._set(bsdf, "Roughness", 0.28)
    pot = M.plaster("PitchPot", tint=(0.58, 0.32, 0.24))

    parts = []
    parts.append(geom.box("pr_pool", (0.25, 0.25, 0.0), (1.55, 1.55, 0.05), tar))
    # duckboards
    for i in range(5):
        parts.append(geom.box(f"pr_board_{i}", (0.18, 0.30 + i * 0.30, 0.05),
                              (1.70, 0.18, 0.05), plank))
    for sx in (0.20, 1.72):
        parts.append(geom.box(f"pr_rail_{sx}", (sx, 0.25, 0.05), (0.08, 1.55, 0.08), dark))
    parts.append(geom.cylinder("pr_pot", (1.55, 0.55, 0.10), 0.22, 0.30, pot, segments=12))
    return geom.join(parts, "pitch_rig"), (2, 2)


def market():
    """Market stall: striped awning, trestle of goods, a set of scales."""
    timber = M.timber()
    dark = M.timber(dark=True)
    canvas = M.cloth("Awning", colour=(0.72, 0.66, 0.50))
    stripe = M.cloth("AwningStripe", colour=(0.55, 0.16, 0.14))
    iron = M.iron()

    parts = []
    for (px, py) in ((0.25, 0.25), (2.55, 0.25), (0.25, 2.35), (2.55, 2.35)):
        parts.append(geom.box(f"mk_post_{px}_{py}", (px, py, 0.0), (0.09, 0.09, 1.15), dark))
    parts.append(geom.box("mk_awning", (0.15, 0.15, 1.12), (2.60, 2.35, 0.07), canvas))
    for i in range(4):
        parts.append(geom.box(f"mk_stripe_{i}", (0.15 + i * 0.66, 0.15, 1.19),
                              (0.30, 2.35, 0.03), stripe))

    parts.append(geom.box("mk_trestle", (0.40, 0.45, 0.0), (2.20, 0.70, 0.52), timber))
    # goods on the trestle
    for i in range(6):
        parts.append(geom.box(f"mk_goods_{i}", (0.52 + i * 0.34, 0.55, 0.52),
                              (0.24, 0.46, 0.16), timber if i % 2 else canvas))
    parts.append(geom.box("mk_scale_post", (2.30, 1.60, 0.0), (0.06, 0.06, 0.85), iron))
    parts.append(geom.box("mk_scale_beam", (2.05, 1.62, 0.82), (0.56, 0.04, 0.04), iron))
    return geom.join(parts, "market"), (3, 3)


def granary():
    """Granary: stone-walled food store with a wide loading arch."""
    stone = M.castle_stone()
    roof = M.thatch()
    dark = M.timber(dark=True)
    sack = M.cloth("Sack", colour=(0.66, 0.58, 0.40))

    parts = []
    parts.append(geom.box("gr_body", (0.10, 0.25, 0.0), (2.80, 2.30, 1.05), stone))
    parts.append(geom.gable("gr_roof", (0.10, 0.25, 1.05), (2.80, 2.30, 0.72),
                            roof, overhang=0.20))
    parts.append(geom.arch_doorway("gr_door", (1.15, 0.18, 0.0), 0.78, 0.82, 0.10, dark))
    for i, (sx, sy) in enumerate(((0.30, 0.05), (0.62, 0.02), (2.45, 0.06))):
        parts.append(geom.box(f"gr_sack_{i}", (sx, sy, 0.0), (0.26, 0.22, 0.28), sack,
                              rot_z=0.3 * i))
    return geom.join(parts, "granary"), (3, 3)


def wheat_farm():
    """Farmstead: cottage plus a ploughed strip of field."""
    wall = M.plaster(tint=(0.78, 0.71, 0.57))
    roof = M.thatch()
    dark = M.timber(dark=True)
    soil = M.plaster("Furrow", tint=(0.40, 0.30, 0.20))
    crop, nt, bsdf = M._new("Wheat")
    M._set(bsdf, "Base Color", (0.72, 0.62, 0.26, 1.0))
    M._set(bsdf, "Roughness", 0.9)

    parts = []
    parts.append(geom.box("wf_body", (0.20, 1.85, 0.0), (1.65, 1.00, 0.72), wall))
    parts.append(geom.gable("wf_roof", (0.20, 1.85, 0.72), (1.65, 1.00, 0.55),
                            roof, overhang=0.16))
    parts.append(geom.arch_doorway("wf_door", (0.85, 1.78, 0.0), 0.38, 0.52, 0.09, dark))

    # field furrows in front
    for i in range(6):
        parts.append(geom.box(f"wf_furrow_{i}", (0.15, 0.20 + i * 0.26, 0.0),
                              (2.70, 0.17, 0.05), soil))
        parts.append(geom.box(f"wf_crop_{i}", (0.18, 0.24 + i * 0.26, 0.05),
                              (2.62, 0.10, 0.20), crop))
    return geom.join(parts, "wheat_farm"), (3, 3)


def mill():
    """Windmill. The one tall silhouette in the economy -- deliberately so."""
    stone = M.castle_stone()
    timber = M.timber(dark=True)
    sail = M.cloth("Sail", colour=(0.76, 0.72, 0.60))
    cap = M.thatch()

    parts = []
    parts.append(geom.cylinder("ml_tower", (1.5, 1.5, 0.0), 0.72, 1.75, stone, segments=14))
    parts.append(geom.cone("ml_cap", (1.5, 1.5, 1.75), 0.80, 0.55, cap, segments=14))
    parts.append(geom.arch_doorway("ml_door", (1.28, 0.74, 0.0), 0.44, 0.62, 0.10, timber))

    # Sails on the -Y face. The shaft points along -Y, so the arms live in the
    # XZ plane and must rotate about Y. The first version made them long in X
    # and rotated about X, which just spun each sail about its own axis and
    # rendered as a couple of stray sticks.
    hub = (1.5, 0.62, 1.45)
    parts.append(geom.box("ml_shaft", (1.46, 0.50, 1.41), (0.08, 0.26, 0.08), timber))
    for i in range(4):
        a = (i / 4) * math.tau + math.pi / 4
        arm = geom.box(f"ml_arm_{i}", hub, (0.055, 0.05, 1.00), timber)
        arm.rotation_euler = (0.0, a, 0.0)
        parts.append(arm)
        blade = geom.box(f"ml_sail_{i}", (hub[0] - 0.005, hub[1] - 0.012, hub[2] + 0.30),
                         (0.20, 0.03, 0.62), sail)
        blade.rotation_euler = (0.0, a, 0.0)
        parts.append(blade)
    return geom.join(parts, "mill"), (3, 3)


def bakery():
    """Bakery: oven dome and chimney against a plastered workshop."""
    wall = M.plaster(tint=(0.80, 0.73, 0.58))
    roof = M.thatch()
    brick = M.castle_stone()
    dark = M.timber(dark=True)

    parts = []
    parts.append(geom.box("bk_body", (0.20, 0.30, 0.0), (1.55, 1.40, 0.80), wall))
    parts.append(geom.gable("bk_roof", (0.20, 0.30, 0.80), (1.55, 1.40, 0.55),
                            roof, overhang=0.16))
    parts.append(geom.arch_doorway("bk_door", (0.82, 0.24, 0.0), 0.40, 0.56, 0.09, dark))
    # oven bulge and chimney
    parts.append(geom.cylinder("bk_oven", (1.78, 1.00, 0.0), 0.34, 0.62, brick, segments=12))
    parts.append(geom.cone("bk_ovencap", (1.78, 1.00, 0.62), 0.36, 0.26, brick, segments=12))
    parts.append(geom.box("bk_chimney", (1.68, 0.94, 0.80), (0.20, 0.20, 0.62), brick))
    return geom.join(parts, "bakery"), (2, 2)


def apple_orchard():
    """Orchard: keeper's hut with fruit trees in rows."""
    wall = M.plaster(tint=(0.76, 0.69, 0.55))
    roof = M.thatch()
    bark = M.timber(dark=True)
    leaf = M.ground_grass(dark=False)
    fruit = M.cloth("Apple", colour=(0.58, 0.14, 0.10))

    parts = []
    parts.append(geom.box("ao_hut", (0.20, 2.05, 0.0), (1.10, 0.80, 0.62), wall))
    parts.append(geom.gable("ao_roof", (0.20, 2.05, 0.62), (1.10, 0.80, 0.42),
                            roof, overhang=0.14))
    for i, (tx, ty) in enumerate(((0.70, 0.55), (1.75, 0.60), (0.75, 1.35),
                                  (1.80, 1.40), (2.45, 0.95))):
        parts.append(geom.box(f"ao_trunk_{i}", (tx, ty, 0.0), (0.10, 0.10, 0.42), bark))
        # rounded crowns: cones read as conifers, which is the wrong orchard
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.30,
                                              location=(tx + 0.05, ty + 0.05, 0.58))
        crown = bpy.context.active_object
        crown.name = f"ao_crown_{i}"
        crown.scale = (1.0, 1.0, 0.80)
        bpy.ops.object.transform_apply(scale=True)
        crown.data.materials.append(leaf)
        M.uv_cube_project(crown)
        parts.append(crown)
        parts.append(geom.box(f"ao_fruit_{i}", (tx - 0.02, ty + 0.16, 0.52),
                              (0.07, 0.07, 0.07), fruit))
    return geom.join(parts, "apple_orchard"), (3, 3)


def dairy_farm():
    """Dairy: byre, fenced paddock and a cow."""
    wall = M.plaster(tint=(0.79, 0.72, 0.57))
    roof = M.thatch()
    rail = M.timber()
    dark = M.timber(dark=True)
    hide = M.plaster("CowHide", tint=(0.72, 0.68, 0.60))

    parts = []
    parts.append(geom.box("df_byre", (0.20, 1.95, 0.0), (1.45, 0.90, 0.68), wall))
    parts.append(geom.gable("df_roof", (0.20, 1.95, 0.68), (1.45, 0.90, 0.48),
                            roof, overhang=0.15))
    parts.append(geom.arch_doorway("df_door", (0.78, 1.88, 0.0), 0.38, 0.50, 0.09, dark))

    # paddock fence along the front and sides
    for i in range(7):
        parts.append(geom.box(f"df_postA_{i}", (0.25 + i * 0.42, 0.22, 0.0),
                              (0.06, 0.06, 0.42), dark))
    parts.append(geom.box("df_railA", (0.25, 0.24, 0.28), (2.60, 0.04, 0.05), rail))
    for i in range(4):
        parts.append(geom.box(f"df_postB_{i}", (0.25, 0.22 + i * 0.45, 0.0),
                              (0.06, 0.06, 0.42), dark))
    parts.append(geom.box("df_railB", (0.27, 0.24, 0.28), (0.04, 1.55, 0.05), rail))

    parts += _ox("df_cow", (1.05, 0.85), hide, dark, rot_z=0.6)
    return geom.join(parts, "dairy_farm"), (3, 3)


REGISTRY.update({
    "quarry": quarry,
    "ox_tether": ox_tether,
    "iron_mine": iron_mine,
    "pitch_rig": pitch_rig,
    "market": market,
    "granary": granary,
    "wheat_farm": wheat_farm,
    "mill": mill,
    "bakery": bakery,
    "apple_orchard": apple_orchard,
    "dairy_farm": dairy_farm,
})


# ---------------------------------------------------------------------------
# Ale chain: hops -> brewery -> inn
# ---------------------------------------------------------------------------

def hops_farm():
    """Hop garden: cottage plus rows of climbing poles strung with vines."""
    wall = M.plaster(tint=(0.78, 0.71, 0.57))
    roof = M.thatch()
    pole = M.timber(dark=True)
    dark = M.iron()
    vine = M.ground_grass(dark=False)

    parts = []
    parts.append(geom.box("hf_body", (0.20, 1.95, 0.0), (1.40, 0.90, 0.70), wall))
    parts.append(geom.gable("hf_roof", (0.20, 1.95, 0.70), (1.40, 0.90, 0.52),
                            roof, overhang=0.15))
    parts.append(geom.arch_doorway("hf_door", (0.78, 1.88, 0.0), 0.38, 0.50, 0.09, dark))

    # rows of hop poles with the vines grown up them
    for row in range(3):
        for col in range(4):
            px = 0.30 + col * 0.62
            py = 0.28 + row * 0.52
            parts.append(geom.box(f"hf_pole_{row}_{col}", (px, py, 0.0),
                                  (0.05, 0.05, 1.05), pole))
            parts.append(geom.cone(f"hf_vine_{row}_{col}", (px + 0.025, py + 0.025, 0.18),
                                   0.15, 0.82, vine, segments=8))
    return geom.join(parts, "hops_farm"), (3, 3)


def brewery():
    """Brewery: stone-built with a vat, a chimney and barrels stacked outside."""
    stone = M.castle_stone()
    roof = M.thatch()
    timber_l = M.timber()
    timber_d = M.timber(dark=True)
    copper, nt, bsdf = M._new("Copper")
    M._set(bsdf, "Base Color", (0.55, 0.32, 0.16, 1.0))
    M._set(bsdf, "Metallic", 0.75)
    M._set(bsdf, "Roughness", 0.42)

    parts = []
    parts.append(geom.box("bw_body", (0.15, 0.85, 0.0), (1.85, 1.55, 1.00), stone))
    parts.append(geom.gable("bw_roof", (0.15, 0.85, 1.00), (1.85, 1.55, 0.62),
                            roof, overhang=0.18))
    parts.append(geom.arch_doorway("bw_door", (0.85, 0.78, 0.0), 0.46, 0.66, 0.10, timber_d))
    parts.append(geom.box("bw_chimney", (1.62, 1.30, 1.00), (0.24, 0.24, 0.70), stone))

    # the copper vat under a little lean-to
    parts.append(geom.cylinder("bw_vat", (2.35, 1.55, 0.0), 0.30, 0.46, copper, segments=14))
    parts.append(geom.cone("bw_vat_cap", (2.35, 1.55, 0.46), 0.32, 0.18, copper, segments=14))

    # barrels waiting outside
    for i, (bx, by) in enumerate(((0.35, 0.30), (0.80, 0.26), (1.25, 0.32))):
        b = geom.cylinder(f"bw_barrel_{i}", (bx, by, 0.0), 0.16, 0.34, timber_l, segments=10)
        parts.append(b)
        parts.append(geom.box(f"bw_hoop_{i}", (bx - 0.17, by - 0.17, 0.13),
                              (0.34, 0.34, 0.04), timber_d))
    return geom.join(parts, "brewery"), (3, 3)


def inn():
    """Inn: a long hall with a hanging sign, benches and a barrel by the door."""
    wall = M.plaster(tint=(0.80, 0.73, 0.59))
    roof = M.thatch()
    timber_l = M.timber()
    timber_d = M.timber(dark=True)
    sign = M.cloth("InnSign", colour=(0.52, 0.16, 0.12))

    parts = []
    parts.append(geom.box("in_body", (0.18, 0.95, 0.0), (2.60, 1.75, 1.05), wall))
    parts.append(geom.gable("in_roof", (0.18, 0.95, 1.05), (2.60, 1.75, 0.70),
                            roof, overhang=0.20))
    parts.append(geom.arch_doorway("in_door", (1.30, 0.88, 0.0), 0.50, 0.72, 0.10, timber_d))

    # half-timbered framing on the front wall
    for i in range(5):
        parts.append(geom.box(f"in_stud_{i}", (0.30 + i * 0.56, 0.92, 0.0),
                              (0.08, 0.06, 1.05), timber_d))
    parts.append(geom.box("in_rail", (0.20, 0.92, 0.62), (2.56, 0.05, 0.08), timber_d))

    # hanging sign on a bracket
    parts.append(geom.box("in_bracket", (2.60, 0.80, 0.92), (0.42, 0.06, 0.06), timber_d))
    parts.append(geom.box("in_signpost", (2.94, 0.80, 0.52), (0.04, 0.04, 0.42), timber_d))
    parts.append(geom.box("in_sign", (2.78, 0.79, 0.50), (0.34, 0.03, 0.28), sign))

    # benches and a barrel outside the door
    for i, by in enumerate((0.34, 0.62)):
        parts.append(geom.box(f"in_bench_{i}", (0.45, by, 0.0), (1.10, 0.16, 0.20), timber_l))
    parts.append(geom.cylinder("in_barrel", (2.25, 0.45, 0.0), 0.19, 0.40, timber_l, segments=10))
    parts.append(geom.box("in_hoop", (2.05, 0.25, 0.16), (0.40, 0.40, 0.05), timber_d))
    return geom.join(parts, "inn"), (3, 3)


REGISTRY.update({
    "hops_farm": hops_farm,
    "brewery": brewery,
    "inn": inn,
})


# ---------------------------------------------------------------------------
# Meat chain: pig farm -> slaughterhouse
# ---------------------------------------------------------------------------

def _pig(name_prefix, origin, hide, dark, rot_z=0.0):
    """A pig. Smaller and rounder than the ox, or it reads as a small cow."""
    ox, oy = origin
    parts = [
        geom.box(f"{name_prefix}_body", (ox, oy, 0.13), (0.40, 0.22, 0.19), hide, rot_z=rot_z),
        geom.box(f"{name_prefix}_head", (ox + 0.36, oy + 0.04, 0.15),
                 (0.14, 0.14, 0.13), hide, rot_z=rot_z),
        geom.box(f"{name_prefix}_snout", (ox + 0.48, oy + 0.07, 0.18),
                 (0.05, 0.07, 0.06), hide, rot_z=rot_z),
    ]
    for i, (lx, ly) in enumerate(((0.04, 0.02), (0.04, 0.17), (0.31, 0.02), (0.31, 0.17))):
        parts.append(geom.box(f"{name_prefix}_leg{i}", (ox + lx, oy + ly, 0.0),
                              (0.05, 0.05, 0.14), dark, rot_z=rot_z))
    return parts


def pig_farm():
    """Pig farm: a sty, a muddy pen and pigs rooting about."""
    wall = M.plaster(tint=(0.78, 0.71, 0.57))
    roof = M.thatch()
    rail = M.timber()
    dark = M.timber(dark=True)
    hide = M.plaster("PigHide", tint=(0.72, 0.55, 0.52))
    mud = M.plaster("Mud", tint=(0.34, 0.26, 0.18))

    parts = []
    parts.append(geom.box("pf_sty", (0.22, 2.00, 0.0), (1.30, 0.82, 0.60), wall))
    parts.append(geom.gable("pf_roof", (0.22, 2.00, 0.60), (1.30, 0.82, 0.46),
                            roof, overhang=0.15))
    parts.append(geom.arch_doorway("pf_door", (0.72, 1.94, 0.0), 0.36, 0.44, 0.09, dark))

    # muddy pen floor
    parts.append(geom.box("pf_mud", (0.25, 0.28, 0.0), (2.45, 1.55, 0.03), mud))

    # fence round the pen
    for i in range(7):
        parts.append(geom.box(f"pf_postA_{i}", (0.25 + i * 0.40, 0.25, 0.0),
                              (0.06, 0.06, 0.40), dark))
    parts.append(geom.box("pf_railA", (0.25, 0.27, 0.26), (2.45, 0.04, 0.05), rail))
    for i in range(4):
        parts.append(geom.box(f"pf_postB_{i}", (0.25, 0.25 + i * 0.45, 0.0),
                              (0.06, 0.06, 0.40), dark))
    parts.append(geom.box("pf_railB", (0.27, 0.27, 0.26), (0.04, 1.50, 0.05), rail))

    # a trough and three pigs
    parts.append(geom.box("pf_trough", (1.85, 0.45, 0.0), (0.55, 0.20, 0.13), rail))
    parts += _pig("pf_pig0", (0.55, 0.55), hide, dark, rot_z=0.4)
    parts += _pig("pf_pig1", (1.25, 1.05), hide, dark, rot_z=2.3)
    parts += _pig("pf_pig2", (0.70, 1.35), hide, dark, rot_z=-0.9)
    return geom.join(parts, "pig_farm"), (3, 3)


def slaughterhouse():
    """Slaughterhouse: block, cleaver, barrels and sides of meat on hooks."""
    wall = M.plaster(tint=(0.76, 0.70, 0.56))
    stone = M.castle_stone()
    roof = M.thatch()
    timber_l = M.timber()
    timber_d = M.timber(dark=True)
    iron = M.iron()
    meat = M.cloth("Meat", colour=(0.52, 0.20, 0.18))

    parts = []
    parts.append(geom.box("sl_body", (0.18, 0.95, 0.0), (1.75, 1.30, 0.92), wall))
    parts.append(geom.gable("sl_roof", (0.18, 0.95, 0.92), (1.75, 1.30, 0.58),
                            roof, overhang=0.17))
    parts.append(geom.arch_doorway("sl_door", (0.82, 0.88, 0.0), 0.44, 0.62, 0.10, timber_d))
    parts.append(geom.box("sl_plinth", (0.14, 0.91, 0.0), (1.83, 1.38, 0.10), stone))

    # open-fronted working area with a rail of hanging meat
    for sx in (0.30, 1.72):
        parts.append(geom.box(f"sl_post_{sx}", (sx, 0.30, 0.0), (0.09, 0.09, 1.00), timber_d))
    parts.append(geom.box("sl_rail", (0.28, 0.32, 0.94), (1.55, 0.06, 0.06), timber_d))
    for i in range(3):
        parts.append(geom.box(f"sl_hook_{i}", (0.52 + i * 0.44, 0.33, 0.80),
                              (0.03, 0.03, 0.14), iron))
        parts.append(geom.box(f"sl_side_{i}", (0.45 + i * 0.44, 0.29, 0.42),
                              (0.18, 0.11, 0.40), meat))

    # chopping block with a cleaver
    parts.append(geom.cylinder("sl_block", (1.30, 0.62, 0.0), 0.22, 0.34, timber_l, segments=12))
    parts.append(geom.box("sl_cleaver", (1.24, 0.58, 0.34), (0.16, 0.03, 0.11), iron))
    parts.append(geom.cylinder("sl_barrel", (0.42, 0.66, 0.0), 0.17, 0.36, timber_l, segments=10))
    return geom.join(parts, "slaughterhouse"), (2, 2)


def hunter():
    """
    Hunter's hut: a lean-to, a drying rack of hides, and a rack of horns.

    Reads as the wild end of the food chain rather than another farm building --
    no plaster, no thatch, just poles and skins.
    """
    timber_l = M.timber()
    timber_d = M.timber(dark=True)
    hide = M.cloth("StretchedHide", colour=(0.62, 0.47, 0.30))
    pale = M.cloth("HunterHorn", colour=(0.20, 0.17, 0.13))
    stone = M.rough_stone("HunterStone")

    parts = []
    # lean-to: a low back wall and a single sloped roof on poles
    parts.append(geom.box("hu_plinth", (0.10, 0.86, 0.0), (1.30, 1.02, 0.08), stone))
    parts.append(geom.box("hu_back", (0.14, 1.72, 0.08), (1.22, 0.12, 0.74), timber_d))
    for i, sx in enumerate((0.18, 1.24)):
        parts.append(geom.box(f"hu_post_{i}", (sx, 0.92, 0.08), (0.10, 0.10, 0.52), timber_d))
    # roof slopes from the tall back wall down to the short front posts
    for i in range(7):
        y = 0.90 + i * 0.135
        z = 0.60 + i * 0.038
        parts.append(geom.box(f"hu_roof_{i}", (0.10, y, z), (1.30, 0.15, 0.05), timber_l))
    # walls of stacked poles on one side only, so the front stays open
    for i in range(5):
        parts.append(geom.box(f"hu_wall_{i}", (0.14, 1.10, 0.10 + i * 0.14),
                              (0.09, 0.66, 0.11), timber_l))

    # drying rack out front with two hides stretched on it
    for i, sx in enumerate((0.22, 1.28)):
        parts.append(geom.box(f"hu_rpost_{i}", (sx, 0.18, 0.0), (0.07, 0.07, 0.80), timber_d))
    parts.append(geom.box("hu_rail", (0.20, 0.20, 0.74), (1.14, 0.05, 0.05), timber_d))
    for i in range(2):
        parts.append(geom.box(f"hu_hide_{i}", (0.34 + i * 0.50, 0.17, 0.30),
                              (0.40, 0.02, 0.44), hide))

    # a pair of horns nailed up on the back wall
    for i, sx in enumerate((0.62, 0.80)):
        parts.append(geom.box(f"hu_horn_{i}", (sx, 1.70, 0.62), (0.035, 0.04, 0.24), pale))

    parts.append(geom.cylinder("hu_barrel", (1.10, 0.55, 0.0), 0.16, 0.32, timber_l, segments=10))
    return geom.join(parts, "hunter"), (2, 2)


# --- fortifications --------------------------------------------------------

def wall():
    """
    One tile of curtain wall.

    Crenellated on all four sides rather than along its length. A 1x1 segment
    has no idea which way the run goes -- it is placed tile by tile and the
    player may turn a corner anywhere -- so merlons that only ran one way would
    be wrong on half the wall. Where two segments abut, the joint merlons
    interpenetrate, which at 45 px per tile reads as a continuous battlement.
    """
    stone = M.castle_stone()
    parts = []
    h = 0.92
    parts.append(geom.box("wl_body", (0.0, 0.0, 0.0), (1.0, 1.0, h), stone))
    # a slight batter at the foot, so a long run is not a flat slab
    parts.append(geom.box("wl_foot", (-0.03, -0.03, 0.0), (1.06, 1.06, 0.14), stone))
    parts += geom.crenellate("wl_cr", (0.0, 0.0), 1.0, 1.0, stone,
                             merlon=0.24, gap=0.18, height=0.20, thickness=0.14, z=h)
    return geom.join(parts, "wall"), (1, 1)


def tower():
    """Square tower, head and shoulders above the curtain so it reads as a tower."""
    stone = M.castle_stone()
    rough = M.rough_stone("TowerFooting")
    parts = []
    h = 1.55
    parts.append(geom.box("tw_plinth", (-0.06, -0.06, 0.0), (2.12, 2.12, 0.18), rough))
    parts.append(geom.box("tw_body", (0.0, 0.0, 0.0), (2.0, 2.0, h), stone))
    # string course, to break up two units of blank wall
    parts.append(geom.box("tw_band", (-0.05, -0.05, h - 0.42), (2.10, 2.10, 0.09), stone))
    parts.append(geom.box("tw_deck", (-0.09, -0.09, h), (2.18, 2.18, 0.10), stone))
    parts += geom.crenellate("tw_cr", (-0.09, -0.09), 2.18, 2.18, stone,
                             merlon=0.26, gap=0.20, height=0.26, thickness=0.16, z=h + 0.10)
    # arrow slits on each face
    for i, (x, y, w, d) in enumerate([
        (0.92, -0.01, 0.16, 0.06), (0.92, 1.95, 0.16, 0.06),
        (-0.01, 0.92, 0.06, 0.16), (1.95, 0.92, 0.06, 0.16),
    ]):
        parts.append(geom.box(f"tw_slit_{i}", (x, y, 0.78), (w, d, 0.34),
                              M.timber("SlitDark", dark=True)))
    return geom.join(parts, "tower"), (2, 2)


def gatehouse():
    """
    Gate tower with an arch on every face.

    Buildings in this game do not rotate -- only the camera does -- so a gate
    with a single fixed passage would be unusable on three sides of a castle.
    Opening all four faces makes it correct from any approach, and a gate tower
    pierced both ways is a real enough thing to look deliberate.
    """
    stone = M.castle_stone()
    rough = M.rough_stone("GateFooting")
    timber_d = M.timber("GateTimber", dark=True)
    parts = []
    h = 1.30

    parts.append(geom.box("gh_plinth", (-0.06, -0.06, 0.0), (2.12, 2.12, 0.16), rough))
    # four corner piers with the passage crossing between them
    for i, (x, y) in enumerate([(0.0, 0.0), (1.32, 0.0), (0.0, 1.32), (1.32, 1.32)]):
        parts.append(geom.box(f"gh_pier_{i}", (x, y, 0.0), (0.68, 0.68, h), stone))
    # lintel band tying the piers together above the openings
    parts.append(geom.box("gh_lintel", (0.0, 0.0, h - 0.30), (2.0, 2.0, 0.30), stone))
    parts.append(geom.box("gh_deck", (-0.10, -0.10, h), (2.20, 2.20, 0.11), stone))
    parts += geom.crenellate("gh_cr", (-0.10, -0.10), 2.20, 2.20, stone,
                             merlon=0.26, gap=0.20, height=0.24, thickness=0.16, z=h + 0.11)
    # portcullis grilles set back in each opening
    for i in range(2):
        y = 0.62 + i * 0.74
        parts.append(geom.box(f"gh_grille_x_{i}", (0.66, y, 0.66), (0.68, 0.04, 0.34), timber_d))
        parts.append(geom.box(f"gh_grille_y_{i}", (y, 0.66, 0.66), (0.04, 0.68, 0.34), timber_d))
    return geom.join(parts, "gatehouse"), (2, 2)


def barracks():
    """Barracks: hall, weapon racks and a pell for practice, behind a low wall."""
    stone = M.castle_stone()
    rough = M.rough_stone("BarracksFooting")
    roof = M.timber("BarracksRoof", dark=True)
    timber_l = M.timber()
    timber_d = M.timber(dark=True)
    steel = M.iron()
    banner = M.cloth("BarracksBanner", colour=(0.58, 0.14, 0.12))

    parts = []
    parts.append(geom.box("ba_plinth", (0.08, 1.28, 0.0), (2.84, 1.64, 0.12), rough))
    parts.append(geom.box("ba_hall", (0.14, 1.34, 0.0), (2.72, 1.52, 1.02), stone))
    parts.append(geom.gable("ba_roof", (0.14, 1.34, 1.02), (2.72, 1.52, 0.62),
                            roof, overhang=0.18))
    parts.append(geom.arch_doorway("ba_door", (1.28, 1.26, 0.0), 0.50, 0.70, 0.12, timber_d))

    # low wall enclosing the training yard at the front
    for i, (x, y, w, d) in enumerate([
        (0.08, 0.10, 2.84, 0.10), (0.08, 0.10, 0.10, 1.20), (2.82, 0.10, 0.10, 1.20),
    ]):
        parts.append(geom.box(f"ba_yard_{i}", (x, y, 0.0), (w, d, 0.30), stone))

    # pell -- the practice post, scarred with a couple of hoops
    parts.append(geom.cylinder("ba_pell", (0.80, 0.72, 0.0), 0.10, 0.86, timber_d, segments=10))
    for i, z in enumerate((0.34, 0.62)):
        parts.append(geom.cylinder(f"ba_pellband_{i}", (0.80, 0.72, z), 0.115, 0.05,
                                   steel, segments=10))

    # weapon rack with spears standing in it
    parts.append(geom.box("ba_rack", (1.70, 0.44, 0.0), (1.00, 0.14, 0.20), timber_l))
    parts.append(geom.box("ba_rackbar", (1.70, 0.46, 0.62), (1.00, 0.06, 0.06), timber_l))
    for i in range(5):
        x = 1.78 + i * 0.21
        parts.append(geom.cylinder(f"ba_spear_{i}", (x, 0.50, 0.10), 0.022, 0.86,
                                   timber_d, segments=6))
        parts.append(geom.cone(f"ba_tip_{i}", (x, 0.50, 0.96), 0.038, 0.13, steel))

    # banner on the hall front
    parts.append(geom.box("ba_pole", (0.42, 1.24, 0.0), (0.07, 0.07, 1.60), timber_d))
    parts.append(geom.box("ba_flag", (0.49, 1.25, 1.06), (0.42, 0.03, 0.44), banner))
    return geom.join(parts, "barracks"), (3, 3)


def _upright_wheel(name, centre, radius, width, mat, segments=12):
    """A wheel standing on its rim, axle along X."""
    o = geom.cylinder(name, (0.0, 0.0, 0.0), radius, width, mat, segments=segments)
    o.rotation_euler = (0.0, math.pi / 2.0, 0.0)
    cx, cy, cz = centre
    o.location = (cx - width / 2.0, cy, cz)
    return o


def _beam_y(name, centre, length, radius, mat, segments=8):
    """A log lying along Y, centred on `centre`."""
    o = geom.cylinder(name, (0.0, 0.0, 0.0), radius, length, mat, segments=segments)
    o.rotation_euler = (-math.pi / 2.0, 0.0, 0.0)
    cx, cy, cz = centre
    o.location = (cx, cy + length / 2.0, cz)
    return o


def siege_camp():
    """Siege camp: an open workshop yard where rams and catapults are built.

    Open on three sides on purpose. A closed shed reads as one more barn at
    this size, and the point of the building is that you can see a machine
    on the stocks.
    """
    rough = M.rough_stone("SiegeFooting")
    timber_l = M.timber("SiegeTimber")
    timber_d = M.timber("SiegeTimberDark", dark=True)
    roof = M.timber("SiegeRoof", dark=True)
    steel = M.iron()
    shot = M.castle_stone()

    parts = []

    # trampled working yard
    parts.append(geom.box("sc_yard", (0.06, 0.06, 0.0), (2.88, 2.88, 0.06), rough))

    # open shelter across the back: posts, wall plates and a pitched roof
    for i, x in enumerate((0.26, 1.46, 2.66)):
        for j, y in enumerate((1.74, 2.76)):
            parts.append(geom.box(f"sc_post_{i}_{j}", (x - 0.07, y - 0.07, 0.06),
                                  (0.14, 0.14, 0.94), timber_d))
    parts.append(geom.box("sc_plate_f", (0.12, 1.67, 1.00), (2.72, 0.14, 0.10), timber_d))
    parts.append(geom.box("sc_plate_b", (0.12, 2.69, 1.00), (2.72, 0.14, 0.10), timber_d))
    parts.append(geom.gable("sc_roof", (0.12, 1.67, 1.10), (2.72, 1.16, 0.44),
                            roof, overhang=0.17))
    # planked back wall, so the shelter has a mass to read against
    for i in range(5):
        parts.append(geom.box(f"sc_plank_{i}", (0.14, 2.78, 0.10 + i * 0.19),
                              (2.68, 0.06, 0.16), timber_l))

    # timber stock under the shelter, cut to length and stacked
    for i in range(3):
        parts.append(_beam_y(f"sc_log_{i}", (0.52 + i * 0.15, 1.92, 0.14), 0.86, 0.065, timber_l))
    for i in range(2):
        parts.append(_beam_y(f"sc_log2_{i}", (0.60 + i * 0.15, 1.96, 0.27), 0.86, 0.065, timber_d))

    # workbench with a hewn beam clamped on it
    parts.append(geom.box("sc_bench", (1.86, 2.14, 0.06), (0.92, 0.34, 0.52), timber_d))
    parts.append(geom.box("sc_benchtop", (1.80, 2.08, 0.58), (1.04, 0.46, 0.07), timber_l))
    parts.append(geom.box("sc_workpiece", (1.92, 2.18, 0.65), (0.72, 0.16, 0.11), timber_l))
    parts.append(geom.box("sc_saw", (2.40, 2.02, 0.65), (0.05, 0.44, 0.14), steel))

    # a catapult on the stocks, arm cocked back -- the machine being built
    cx, cy = 0.92, 0.72
    parts.append(geom.box("sc_cat_deck", (cx - 0.30, cy - 0.48, 0.22), (0.60, 0.96, 0.08), timber_d))
    for i, (sx, sy) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        parts.append(_upright_wheel(f"sc_cat_wheel_{i}",
                                    (cx + sx * 0.33, cy + sy * 0.31, 0.19),
                                    0.19, 0.07, timber_d))
        parts.append(_upright_wheel(f"sc_cat_hub_{i}",
                                    (cx + sx * 0.33, cy + sy * 0.31, 0.19),
                                    0.055, 0.08, steel, segments=8))
    # A-frame the throwing arm swings in
    for i, sx in enumerate((-1, 1)):
        parts.append(geom.box(f"sc_cat_leg_{i}", (cx + sx * 0.22 - 0.05, cy - 0.06, 0.30),
                              (0.10, 0.10, 0.54), timber_d))
    parts.append(geom.box("sc_cat_axle", (cx - 0.34, cy - 0.04, 0.82), (0.68, 0.07, 0.07), steel))
    arm = geom.box("sc_cat_arm", (cx - 0.05, cy - 0.02, 0.84), (0.10, 1.02, 0.09), timber_l)
    arm.rotation_euler = (0.62, 0.0, 0.0)
    parts.append(arm)
    bucket = geom.box("sc_cat_bucket", (cx - 0.11, cy + 0.92, 0.86), (0.22, 0.20, 0.16), timber_d)
    bucket.rotation_euler = (0.62, 0.0, 0.0)
    parts.append(bucket)

    # sawing trestle with a beam across it, front right
    for i, y in enumerate((0.42, 1.06)):
        parts.append(geom.box(f"sc_trestle_{i}", (2.06, y - 0.06, 0.06), (0.52, 0.12, 0.40), timber_d))
        parts.append(geom.box(f"sc_trestle_x{i}", (2.16, y - 0.05, 0.20), (0.32, 0.10, 0.08), timber_d))
    parts.append(_beam_y("sc_trestle_beam", (2.32, 0.30, 0.50), 0.94, 0.085, timber_l))

    # stone shot, stacked where the crew can reach it
    for i, (dx, dy, dz) in enumerate([(0.0, 0.0, 0.0), (0.24, 0.05, 0.0), (0.12, 0.26, 0.0),
                                      (0.12, 0.10, 0.19)]):
        parts.append(geom.cylinder(f"sc_shot_{i}", (2.52 + dx, 1.44 + dy, 0.06 + dz),
                                   0.115, 0.19, shot, segments=8))

    return geom.join(parts, "siege_camp"), (3, 3)


def fishery():
    """
    Fisherman's hut: a hut on the bank with a jetty running out from it.

    The jetty is the whole point of the silhouette. A 2x2 hut on a shore is
    otherwise the same shape as a hovel, and the player needs to see at a
    glance which of the two small buildings by the water is the one making
    food. Nets on a drying frame do the rest.
    """
    plaster = M.plaster()
    roof = M.thatch()
    timber_l = M.timber("FishTimber")
    timber_d = M.timber("FishTimberDark", dark=True)
    net = M.cloth("FishNet", colour=(0.58, 0.55, 0.42))

    parts = []
    parts.append(geom.box("fh_hut", (0.12, 0.98, 0.0), (1.06, 0.88, 0.62), plaster))
    parts.append(geom.gable("fh_roof", (0.12, 0.98, 0.62), (1.06, 0.88, 0.40),
                            roof, overhang=0.14))
    parts.append(geom.box("fh_door", (0.52, 0.92, 0.0), (0.26, 0.08, 0.42), timber_d))

    # jetty running out toward the water, on posts
    parts.append(geom.box("fh_jetty", (0.62, 0.06, 0.20), (0.46, 0.94, 0.06), timber_l))
    for i, y in enumerate((0.14, 0.50, 0.86)):
        for j, x in enumerate((0.66, 1.02)):
            parts.append(geom.cylinder(f"fh_post_{i}_{j}", (x, y, 0.0), 0.038, 0.22,
                                       timber_d, segments=6))

    # drying frame with a net slung on it
    for i, x in enumerate((0.14, 0.52)):
        parts.append(geom.cylinder(f"fh_frame_{i}", (x, 0.60, 0.0), 0.032, 0.56,
                                   timber_d, segments=6))
    parts.append(geom.cylinder("fh_bar", (0.14, 0.60, 0.54), 0.028, 0.40, timber_d,
                               segments=6))
    parts[-1].rotation_euler = (0.0, math.pi / 2.0, 0.0)
    parts.append(geom.box("fh_net", (0.15, 0.58, 0.18), (0.36, 0.04, 0.36), net))

    # a couple of creels by the door
    for i, (x, y) in enumerate(((0.24, 0.86), (0.40, 0.80))):
        parts.append(geom.cylinder(f"fh_creel_{i}", (x, y, 0.0), 0.085, 0.13,
                                   timber_l, segments=8))
    return geom.join(parts, "fishery"), (2, 2)


def depot():
    """
    Storehouse: an open-fronted shed with goods stacked under it.

    Open at the front on purpose. Every other 2x2 in the game is a closed hut,
    and the one thing the player needs to read here is that this is a place
    things are PUT -- so the load is visible from the road, and a barrow stands
    outside it.
    """
    plaster = M.plaster(tint=(0.78, 0.72, 0.58))
    roof = M.timber("DepotRoof", dark=True)
    timber_l = M.timber("DepotTimber")
    timber_d = M.timber("DepotTimberDark", dark=True)
    sack = M.cloth("DepotSack", colour=(0.58, 0.52, 0.36))
    stone = M.rough_stone("DepotFooting")

    parts = []
    parts.append(geom.box("dp_pad", (0.06, 0.06, 0.0), (1.88, 1.88, 0.08), stone))
    # back and side walls; the front stands on posts
    parts.append(geom.box("dp_back", (0.10, 1.62, 0.08), (1.80, 0.24, 0.86), plaster))
    parts.append(geom.box("dp_left", (0.10, 0.72, 0.08), (0.22, 0.92, 0.80), plaster))
    for i, x in enumerate((1.62, 1.62)):
        parts.append(geom.box(f"dp_post_{i}", (x, 0.30 + i * 0.0, 0.08), (0.16, 0.16, 0.86),
                              timber_d))
    parts.append(geom.box("dp_post_l", (0.16, 0.30, 0.08), (0.16, 0.16, 0.86), timber_d))
    parts.append(geom.box("dp_lintel", (0.10, 0.28, 0.94), (1.80, 0.20, 0.12), timber_d))
    parts.append(geom.gable("dp_roof", (0.10, 0.28, 1.02), (1.80, 1.58, 0.52),
                            roof, overhang=0.20))

    # the load: crates and sacks under the open front
    for i, (x, y, w_, d_, h) in enumerate([
        (0.34, 0.60, 0.40, 0.36, 0.34), (0.80, 0.56, 0.34, 0.32, 0.28),
        (0.36, 1.02, 0.36, 0.34, 0.26), (1.16, 0.62, 0.36, 0.34, 0.30),
    ]):
        parts.append(geom.box(f"dp_crate_{i}", (x, y, 0.08), (w_, d_, h), timber_l,
                              rot_z=0.10 * (i % 3)))
    for i, (x, y) in enumerate(((0.86, 1.04), (1.20, 1.06))):
        parts.append(geom.cylinder(f"dp_sack_{i}", (x, y, 0.08), 0.15, 0.30, sack,
                                   segments=8))

    # a barrow outside, so it reads as a place things move through
    parts.append(geom.box("dp_barrow", (1.30, 0.10, 0.16), (0.44, 0.30, 0.14), timber_l))
    parts.append(geom.cylinder("dp_wheel", (1.34, 0.10, 0.10), 0.10, 0.05, timber_d,
                               segments=10))
    parts[-1].rotation_euler = (0.0, math.pi / 2.0, 0.0)
    return geom.join(parts, "depot"), (2, 2)


REGISTRY.update({
    "barracks": barracks,
    "fishery": fishery,
    "depot": depot,
    "siege_camp": siege_camp,
    "pig_farm": pig_farm,
    "slaughterhouse": slaughterhouse,
    "hunter": hunter,
    "wall": wall,
    "tower": tower,
    "gatehouse": gatehouse,
})


# ---------------------------------------------------------------------------
# Stronghold systems: weapons, religion, fear, castle extras
#
# Each builder is a silhouette first -- at 45 px per tile the details that
# survive are height, roof pitch and a couple of props. Names below are the
# game's building ids and must stay in lockstep with BUILDINGS in defs.ts.
# ---------------------------------------------------------------------------

def stairs():
    """A 1x1 stair flight onto the wall-walk."""
    stone = M.castle_stone()
    parts = [geom.box("st_base", (0.05, 0.05, 0.0), (0.90, 0.90, 0.12), stone)]
    for i in range(5):
        t = i / 5.0
        parts.append(geom.box(f"st_step_{i}", (0.10, 0.08 + t * 0.62, i * 0.14),
                              (0.80, 0.22, 0.14), stone))
    parts += geom.crenellate("st_cr", (0.0, 0.72), 1.0, 0.28, stone,
                             merlon=0.22, gap=0.16, height=0.16, thickness=0.12, z=0.72)
    return geom.join(parts, "stairs"), (1, 1)


def moat():
    """A 1x1 flooded ditch. Dark water in a cut bank."""
    water, nt, bsdf = M._new("MoatWater")
    M._set(bsdf, "Base Color", (0.12, 0.22, 0.28, 1.0))
    M._set(bsdf, "Roughness", 0.18)
    bank = M.rough_stone("MoatBank")
    parts = [
        geom.box("mo_bank", (0.0, 0.0, 0.0), (1.0, 1.0, 0.10), bank),
        geom.box("mo_water", (0.08, 0.08, 0.02), (0.84, 0.84, 0.06), water),
    ]
    return geom.join(parts, "moat"), (1, 1)


def killing_pit():
    """A 1x1 spike pit, lightly boarded so it reads as a trap not a hole."""
    dark = M.timber(dark=True)
    steel = M.iron()
    soil = M.plaster("PitSoil", tint=(0.28, 0.20, 0.12))
    parts = [geom.box("kp_hole", (0.12, 0.12, 0.0), (0.76, 0.76, 0.04), soil)]
    for i in range(4):
        x = 0.28 + (i % 2) * 0.36
        y = 0.28 + (i // 2) * 0.36
        parts.append(geom.cone(f"kp_spike_{i}", (x, y, 0.04), 0.05, 0.28, steel))
    parts.append(geom.box("kp_plank_a", (0.10, 0.42, 0.22), (0.80, 0.08, 0.04), dark))
    parts.append(geom.box("kp_plank_b", (0.42, 0.10, 0.26), (0.08, 0.80, 0.04), dark))
    return geom.join(parts, "killing_pit"), (1, 1)


def lookout_tower():
    """A slimmer 2x2 tower -- same family as tower(), shorter and cheaper."""
    stone = M.castle_stone()
    rough = M.rough_stone("LookoutFoot")
    parts = [
        geom.box("lt_plinth", (0.10, 0.10, 0.0), (1.80, 1.80, 0.14), rough),
        geom.box("lt_body", (0.22, 0.22, 0.0), (1.56, 1.56, 1.35), stone),
        geom.box("lt_deck", (0.12, 0.12, 1.35), (1.76, 1.76, 0.08), stone),
    ]
    parts += geom.crenellate("lt_cr", (0.12, 0.12), 1.76, 1.76, stone,
                             merlon=0.22, gap=0.18, height=0.22, thickness=0.14, z=1.43)
    return geom.join(parts, "lookout_tower"), (2, 2)


def _workshop(name, w, d, colour, rack=None):
    """Shared timber workshop: open front, workbench, optional rack of product."""
    wall = M.plaster(tint=colour)
    roof = M.thatch()
    timber = M.timber(dark=True)
    plank = M.timber()
    parts = [
        geom.box(f"{name}_back", (0.16, 1.10, 0.0), (w - 0.32, 0.16, 0.88), wall),
        geom.box(f"{name}_l", (0.16, 0.28, 0.0), (0.14, 0.84, 0.80), wall),
        geom.box(f"{name}_r", (w - 0.30, 0.28, 0.0), (0.14, 0.84, 0.80), wall),
        geom.gable(f"{name}_roof", (0.10, 0.20, 0.84), (w - 0.20, 1.12, 0.44),
                   roof, overhang=0.14),
        geom.box(f"{name}_bench", (0.40, 0.40, 0.0), (w - 0.90, 0.36, 0.48), plank),
    ]
    for px in (0.20, w - 0.30):
        parts.append(geom.box(f"{name}_post", (px, 0.24, 0.0), (0.10, 0.10, 0.86), timber))
    if rack:
        for i, (bx, by, bw, bd, bh, mat) in enumerate(rack):
            parts.append(geom.box(f"{name}_rack_{i}", (bx, by, 0.48), (bw, bd, bh), mat))
    return geom.join(parts, name), (2, 2)


def fletcher():
    timber = M.timber()
    return _workshop("fletcher", 2.0, 2.0, (0.74, 0.66, 0.52),
                     rack=[(0.50, 0.46, 0.70, 0.08, 0.06, timber),
                           (0.55, 0.50, 0.08, 0.08, 0.55, timber),
                           (0.78, 0.50, 0.08, 0.08, 0.50, timber),
                           (1.00, 0.50, 0.08, 0.08, 0.58, timber)])


def poleturner():
    timber = M.timber(dark=True)
    return _workshop("poleturner", 2.0, 2.0, (0.70, 0.62, 0.48),
                     rack=[(0.48, 0.44, 0.90, 0.10, 0.08, timber),
                           (0.55, 0.48, 0.06, 0.06, 0.70, timber),
                           (0.80, 0.48, 0.06, 0.06, 0.78, timber),
                           (1.05, 0.48, 0.06, 0.06, 0.66, timber)])


def blacksmith():
    stone = M.castle_stone()
    dark = M.timber(dark=True)
    steel = M.iron()
    roof = M.thatch()
    parts = [
        geom.box("bs_body", (0.14, 0.30, 0.0), (1.72, 1.50, 0.78), stone),
        geom.gable("bs_roof", (0.14, 0.30, 0.78), (1.72, 1.50, 0.50), roof, overhang=0.14),
        geom.arch_doorway("bs_door", (0.78, 0.22, 0.0), 0.42, 0.58, 0.10, dark),
        geom.box("bs_hearth", (1.20, 1.10, 0.0), (0.46, 0.46, 0.42), stone),
        geom.box("bs_anvil", (0.55, 0.70, 0.48), (0.36, 0.18, 0.16), steel),
        geom.cylinder("bs_chimney", (1.42, 1.32, 0.78), 0.10, 0.55, stone, segments=8),
    ]
    return geom.join(parts, "blacksmith"), (2, 2)


def tanner():
    hide = M.plaster("Hide", tint=(0.55, 0.38, 0.22))
    return _workshop("tanner", 2.0, 2.0, (0.68, 0.58, 0.44),
                     rack=[(0.48, 0.42, 0.28, 0.40, 0.04, hide),
                           (0.82, 0.42, 0.28, 0.40, 0.04, hide),
                           (1.16, 0.42, 0.28, 0.40, 0.04, hide)])


def armourer():
    steel = M.iron()
    stone = M.castle_stone()
    roof = M.thatch()
    dark = M.timber(dark=True)
    parts = [
        geom.box("ar_body", (0.12, 0.28, 0.0), (1.76, 1.52, 0.82), stone),
        geom.gable("ar_roof", (0.12, 0.28, 0.82), (1.76, 1.52, 0.48), roof, overhang=0.14),
        geom.arch_doorway("ar_door", (0.76, 0.20, 0.0), 0.44, 0.60, 0.10, dark),
        geom.box("ar_dummy", (1.35, 0.70, 0.0), (0.22, 0.18, 0.70), steel),
        geom.box("ar_helm", (1.36, 0.71, 0.70), (0.20, 0.16, 0.16), steel),
    ]
    return geom.join(parts, "armourer"), (2, 2)


def armoury():
    """Stone warehouse with weapon racks -- the finished-arms store."""
    stone = M.castle_stone()
    roof = M.timber("ArmouryRoof", dark=True)
    dark = M.timber(dark=True)
    steel = M.iron()
    parts = [
        geom.box("ay_body", (0.12, 0.20, 0.0), (2.76, 2.60, 1.10), stone),
        geom.gable("ay_roof", (0.12, 0.20, 1.10), (2.76, 2.60, 0.58), roof, overhang=0.16),
        geom.arch_doorway("ay_door", (1.15, 0.12, 0.0), 0.70, 0.82, 0.12, dark),
    ]
    for i in range(4):
        parts.append(geom.box(f"ay_rack_{i}", (0.35 + i * 0.60, 1.80, 0.20),
                              (0.10, 0.50, 0.70), dark))
        parts.append(geom.box(f"ay_blade_{i}", (0.32 + i * 0.60, 1.92, 0.40),
                              (0.16, 0.08, 0.42), steel))
    return geom.join(parts, "armoury"), (3, 3)


def mercenary_post():
    """Open yard with a striped tent -- hired swords, not drilled men."""
    canvas = M.cloth("MercCanvas", colour=(0.72, 0.62, 0.42))
    stripe = M.cloth("MercStripe", colour=(0.50, 0.16, 0.12))
    dark = M.timber(dark=True)
    sand = M.plaster("MercYard", tint=(0.62, 0.52, 0.36))
    parts = [geom.box("mp_yard", (0.08, 0.08, 0.0), (2.84, 2.84, 0.06), sand)]
    for (px, py) in ((0.55, 0.70), (2.30, 0.70), (0.55, 2.20), (2.30, 2.20)):
        parts.append(geom.box(f"mp_pole_{px}", (px, py, 0.06), (0.08, 0.08, 1.15), dark))
    parts.append(geom.box("mp_roof", (0.40, 0.55, 1.18), (2.20, 1.80, 0.08), canvas))
    for i in range(3):
        parts.append(geom.box(f"mp_stripe_{i}", (0.40 + i * 0.74, 0.55, 1.26),
                              (0.28, 1.80, 0.03), stripe))
    parts.append(geom.box("mp_chest", (1.20, 1.30, 0.06), (0.55, 0.38, 0.32), dark))
    return geom.join(parts, "mercenary_post"), (3, 3)


def chapel():
    stone = M.castle_stone()
    roof = M.thatch()
    dark = M.timber(dark=True)
    parts = [
        geom.box("ch_nave", (0.18, 0.22, 0.0), (1.64, 1.56, 0.82), stone),
        geom.gable("ch_roof", (0.18, 0.22, 0.82), (1.64, 1.56, 0.58), roof, overhang=0.14),
        geom.arch_doorway("ch_door", (0.78, 0.14, 0.0), 0.40, 0.62, 0.10, dark),
        geom.box("ch_spire", (0.90, 1.40, 0.82), (0.20, 0.20, 0.70), stone),
    ]
    return geom.join(parts, "chapel"), (2, 2)


def church():
    stone = M.castle_stone()
    roof = M.thatch()
    dark = M.timber(dark=True)
    parts = [
        geom.box("ck_nave", (0.20, 0.30, 0.0), (2.60, 2.40, 1.05), stone),
        geom.gable("ck_roof", (0.20, 0.30, 1.05), (2.60, 2.40, 0.70), roof, overhang=0.18),
        geom.arch_doorway("ck_door", (1.15, 0.20, 0.0), 0.70, 0.85, 0.12, dark),
        geom.box("ck_tower", (2.05, 1.85, 0.0), (0.70, 0.70, 1.85), stone),
        geom.box("ck_spire", (2.22, 2.02, 1.85), (0.36, 0.36, 0.65), stone),
    ]
    return geom.join(parts, "church"), (3, 3)


def cathedral():
    stone = M.castle_stone()
    roof = M.thatch()
    dark = M.timber(dark=True)
    banner = M.cloth("CathBanner", colour=(0.55, 0.12, 0.14))
    parts = [
        geom.box("ca_nave", (0.10, 0.20, 0.0), (2.80, 2.60, 1.25), stone),
        geom.gable("ca_roof", (0.10, 0.20, 1.25), (2.80, 2.60, 0.78), roof, overhang=0.18),
        geom.arch_doorway("ca_door", (1.10, 0.10, 0.0), 0.80, 0.95, 0.14, dark),
        geom.box("ca_tower_l", (0.15, 2.00, 0.0), (0.70, 0.70, 2.15), stone),
        geom.box("ca_tower_r", (2.15, 2.00, 0.0), (0.70, 0.70, 2.15), stone),
        geom.box("ca_pole", (0.42, 2.28, 2.15), (0.08, 0.08, 0.55), dark),
        geom.box("ca_flag", (0.50, 2.30, 2.35), (0.36, 0.03, 0.28), banner),
    ]
    return geom.join(parts, "cathedral"), (3, 3)


def well():
    stone = M.castle_stone()
    timber = M.timber(dark=True)
    water, nt, bsdf = M._new("WellWater")
    M._set(bsdf, "Base Color", (0.18, 0.28, 0.34, 1.0))
    M._set(bsdf, "Roughness", 0.22)
    parts = [
        geom.cylinder("we_kerb", (1.0, 1.0, 0.0), 0.42, 0.28, stone, segments=14),
        geom.cylinder("we_water", (1.0, 1.0, 0.10), 0.32, 0.08, water, segments=12),
        geom.box("we_post_l", (0.62, 0.92, 0.28), (0.08, 0.08, 0.70), timber),
        geom.box("we_post_r", (1.30, 0.92, 0.28), (0.08, 0.08, 0.70), timber),
        geom.box("we_beam", (0.60, 0.92, 0.96), (0.80, 0.08, 0.08), timber),
        geom.cylinder("we_bucket", (1.0, 1.0, 0.55), 0.10, 0.14, timber, segments=8),
    ]
    return geom.join(parts, "well"), (2, 2)


def apothecary():
    wall = M.plaster(tint=(0.78, 0.72, 0.62))
    roof = M.thatch()
    dark = M.timber(dark=True)
    cloth = M.cloth("Herb", colour=(0.28, 0.48, 0.22))
    parts = [
        geom.box("ap_body", (0.16, 0.22, 0.0), (1.68, 1.56, 0.76), wall),
        geom.gable("ap_roof", (0.16, 0.22, 0.76), (1.68, 1.56, 0.52), roof, overhang=0.14),
        geom.arch_doorway("ap_door", (0.78, 0.14, 0.0), 0.40, 0.56, 0.09, dark),
        geom.box("ap_sign", (0.30, 0.12, 0.62), (0.28, 0.04, 0.22), cloth),
    ]
    return geom.join(parts, "apothecary"), (2, 2)


def garden():
    hedge = M.plaster("Hedge", tint=(0.28, 0.46, 0.18))
    path = M.plaster("GardenPath", tint=(0.62, 0.54, 0.38))
    flower = M.cloth("Flower", colour=(0.70, 0.22, 0.28))
    parts = [geom.box("gd_path", (1.20, 0.20, 0.0), (0.60, 2.60, 0.04), path)]
    for i, (x, y) in enumerate(((0.25, 0.30), (0.25, 1.20), (0.25, 2.10),
                                (2.05, 0.30), (2.05, 1.20), (2.05, 2.10))):
        parts.append(geom.box(f"gd_hedge_{i}", (x, y, 0.0), (0.70, 0.70, 0.28), hedge))
        parts.append(geom.cylinder(f"gd_fl_{i}", (x + 0.35, y + 0.35, 0.28),
                                   0.08, 0.16, flower, segments=6))
    return geom.join(parts, "garden"), (3, 3)


def statue():
    stone = M.castle_stone()
    plinth = M.rough_stone("StatuePlinth")
    parts = [
        geom.box("st_plinth", (0.45, 0.45, 0.0), (1.10, 1.10, 0.28), plinth),
        geom.box("st_body", (0.75, 0.78, 0.28), (0.50, 0.44, 0.85), stone),
        geom.box("st_head", (0.82, 0.84, 1.13), (0.36, 0.32, 0.28), stone),
    ]
    return geom.join(parts, "statue"), (2, 2)


def gallows():
    timber = M.timber(dark=True)
    rope = M.cloth("GallowsRope", colour=(0.42, 0.34, 0.22))
    parts = [
        geom.box("ga_deck", (0.20, 0.40, 0.0), (1.60, 1.20, 0.18), timber),
        geom.box("ga_post_l", (0.35, 0.90, 0.18), (0.12, 0.12, 1.25), timber),
        geom.box("ga_post_r", (1.53, 0.90, 0.18), (0.12, 0.12, 1.25), timber),
        geom.box("ga_beam", (0.35, 0.90, 1.40), (1.30, 0.12, 0.12), timber),
        geom.box("ga_rope", (0.95, 0.94, 0.85), (0.04, 0.04, 0.55), rope),
    ]
    return geom.join(parts, "gallows"), (2, 2)


def stocks():
    timber = M.timber(dark=True)
    parts = [
        geom.box("sk_posts", (0.55, 0.70, 0.0), (0.12, 0.12, 0.70), timber),
        geom.box("sk_posts_r", (1.33, 0.70, 0.0), (0.12, 0.12, 0.70), timber),
        geom.box("sk_board", (0.50, 0.62, 0.55), (1.00, 0.28, 0.12), timber),
    ]
    return geom.join(parts, "stocks"), (2, 2)


def round_tower():
    stone = M.castle_stone()
    dark = M.iron()
    parts = [
        geom.cylinder("rt_body", (1.5, 1.5, 0.0), 1.42, 2.15, stone, segments=16),
        geom.cylinder("rt_deck", (1.5, 1.5, 2.15), 1.48, 0.08, stone, segments=16),
    ]
    parts += geom.crenellate("rt_cren", (0.12, 0.12), 2.76, 2.76, stone,
                             merlon=0.28, gap=0.22, height=0.28, thickness=0.14, z=2.23)
    parts.append(geom.box("rt_door", (1.22, -0.04, 0.0), (0.56, 0.16, 0.95), dark))
    return geom.join(parts, "round_tower"), (3, 3)


def perimeter_turret():
    stone = M.castle_stone()
    parts = [
        geom.box("pt_body", (0.08, 0.08, 0.0), (0.84, 0.84, 1.35), stone),
        geom.box("pt_cap", (0.02, 0.02, 1.35), (0.96, 0.96, 0.10), stone),
    ]
    parts += geom.crenellate("pt_cren", (0.02, 0.02), 0.96, 0.96, stone,
                             merlon=0.18, gap=0.14, height=0.20, thickness=0.10, z=1.45)
    return geom.join(parts, "perimeter_turret"), (1, 1)


def drawbridge():
    timber = M.timber(dark=True)
    iron = M.iron()
    parts = [
        geom.box("db_deck", (0.04, -0.20, 0.16), (0.92, 1.40, 0.08), timber),
        geom.box("db_chain_l", (0.12, -0.18, 0.24), (0.05, 0.05, 0.70), iron),
        geom.box("db_chain_r", (0.83, -0.18, 0.24), (0.05, 0.05, 0.70), iron),
    ]
    return geom.join(parts, "drawbridge"), (1, 1)


def oil_smelter():
    stone = M.rough_stone("SmelterStone")
    iron = M.iron()
    tar = M.cloth("Oil", colour=(0.12, 0.10, 0.06))
    parts = [
        geom.box("os_body", (0.20, 0.22, 0.0), (1.60, 1.56, 0.70), stone),
        geom.cylinder("os_vat", (1.0, 1.0, 0.70), 0.42, 0.38, iron, segments=12),
        geom.cylinder("os_oil", (1.0, 1.0, 0.92), 0.36, 0.08, tar, segments=12),
        geom.box("os_flue", (1.45, 0.40, 0.70), (0.22, 0.22, 0.95), stone),
    ]
    return geom.join(parts, "oil_smelter"), (2, 2)


def oil_pot():
    iron = M.iron()
    tar = M.cloth("OilPot", colour=(0.14, 0.10, 0.05))
    parts = [
        geom.cylinder("op_bowl", (0.50, 0.50, 0.0), 0.28, 0.32, iron, segments=10),
        geom.cylinder("op_oil", (0.50, 0.50, 0.22), 0.22, 0.08, tar, segments=10),
    ]
    return geom.join(parts, "oil_pot"), (1, 1)


def water_pot():
    iron = M.iron()
    water = M.cloth("WaterPot", colour=(0.28, 0.48, 0.62))
    parts = [
        geom.cylinder("wp_bowl", (0.50, 0.50, 0.0), 0.28, 0.32, iron, segments=10),
        geom.cylinder("wp_water", (0.50, 0.50, 0.22), 0.22, 0.08, water, segments=10),
    ]
    return geom.join(parts, "water_pot"), (1, 1)


def engineers_guild():
    wall = M.plaster(tint=(0.78, 0.70, 0.54))
    roof = M.thatch()
    timber = M.timber(dark=True)
    parts = [
        geom.box("eg_body", (0.18, 0.20, 0.0), (2.64, 2.60, 0.85), wall),
        geom.gable("eg_roof", (0.18, 0.20, 0.85), (2.64, 2.60, 0.70), roof, overhang=0.16),
        geom.box("eg_beam", (0.18, 1.40, 0.40), (2.64, 0.10, 0.12), timber),
        geom.arch_doorway("eg_door", (1.20, 0.12, 0.0), 0.55, 0.72, 0.10, M.iron()),
    ]
    return geom.join(parts, "engineers_guild"), (3, 3)


def tunnelers_guild():
    stone = M.rough_stone("TunnelStone")
    timber = M.timber(dark=True)
    parts = [
        geom.box("tg_body", (0.15, 0.20, 0.0), (2.70, 2.60, 0.62), stone),
        geom.box("tg_roof", (0.05, 0.10, 0.62), (2.90, 2.80, 0.10), timber),
        geom.box("tg_heap", (1.80, 1.70, 0.0), (0.90, 0.80, 0.45), stone),
        geom.arch_doorway("tg_door", (1.15, 0.12, 0.0), 0.55, 0.58, 0.12, M.iron()),
    ]
    return geom.join(parts, "tunnelers_guild"), (3, 3)


def stables():
    timber = M.timber(dark=True)
    thatch = M.thatch()
    straw = M.cloth("Straw", colour=(0.72, 0.62, 0.28))
    parts = [
        geom.box("st_body", (0.15, 0.18, 0.0), (2.70, 2.64, 0.78), timber),
        geom.gable("st_roof", (0.15, 0.18, 0.78), (2.70, 2.64, 0.62), thatch, overhang=0.18),
        geom.box("st_door", (1.10, 0.08, 0.0), (0.80, 0.12, 0.70), timber),
        geom.box("st_straw", (0.40, 1.80, 0.0), (0.70, 0.70, 0.12), straw),
    ]
    return geom.join(parts, "stables"), (3, 3)


def dog_cage():
    timber = M.timber(dark=True)
    iron = M.iron()
    parts = [
        geom.box("dc_base", (0.25, 0.30, 0.0), (1.50, 1.40, 0.10), timber),
        geom.box("dc_post_l", (0.28, 0.32, 0.10), (0.08, 0.08, 0.70), timber),
        geom.box("dc_post_r", (1.64, 0.32, 0.10), (0.08, 0.08, 0.70), timber),
        geom.box("dc_post_lb", (0.28, 1.60, 0.10), (0.08, 0.08, 0.70), timber),
        geom.box("dc_post_rb", (1.64, 1.60, 0.10), (0.08, 0.08, 0.70), timber),
        geom.box("dc_roof", (0.22, 0.26, 0.80), (1.58, 1.48, 0.08), timber),
        geom.box("dc_bar", (0.50, 0.30, 0.30), (0.04, 1.40, 0.04), iron),
        geom.box("dc_bar2", (1.00, 0.30, 0.30), (0.04, 1.40, 0.04), iron),
        geom.box("dc_bar3", (1.46, 0.30, 0.30), (0.04, 1.40, 0.04), iron),
    ]
    return geom.join(parts, "dog_cage"), (2, 2)


def maypole():
    timber = M.timber(dark=True)
    ribbon = M.cloth("MayRibbon", colour=(0.78, 0.18, 0.22))
    parts = [
        geom.box("mp_pole", (0.92, 0.92, 0.0), (0.10, 0.10, 1.55), timber),
        geom.box("mp_rib1", (0.40, 0.95, 1.20), (1.20, 0.03, 0.04), ribbon),
        geom.box("mp_rib2", (0.95, 0.40, 1.05), (0.03, 1.20, 0.04), ribbon),
    ]
    return geom.join(parts, "maypole"), (2, 2)


def dancing_bear():
    hide = M.cloth("Bear", colour=(0.38, 0.24, 0.12))
    timber = M.timber(dark=True)
    parts = [
        geom.cylinder("db_body", (1.0, 1.0, 0.35), 0.28, 0.55, hide, segments=10),
        geom.cylinder("db_head", (1.0, 1.0, 0.90), 0.18, 0.28, hide, segments=8),
        geom.box("db_post", (0.40, 0.90, 0.0), (0.10, 0.10, 1.10), timber),
    ]
    return geom.join(parts, "dancing_bear"), (2, 2)


def pond():
    water = M.cloth("Pond", colour=(0.22, 0.42, 0.48))
    bank = M.plaster("PondBank", tint=(0.42, 0.48, 0.28))
    parts = [
        geom.box("pd_bank", (0.10, 0.10, 0.0), (2.80, 2.80, 0.08), bank),
        geom.cylinder("pd_water", (1.5, 1.5, 0.04), 1.15, 0.06, water, segments=14),
    ]
    return geom.join(parts, "pond"), (3, 3)


def shrine():
    stone = M.castle_stone()
    parts = [
        geom.box("sh_base", (0.18, 0.22, 0.0), (0.64, 0.56, 0.14), stone),
        geom.box("sh_body", (0.28, 0.30, 0.14), (0.44, 0.40, 0.55), stone),
        geom.box("sh_cap", (0.22, 0.24, 0.69), (0.56, 0.52, 0.08), stone),
    ]
    return geom.join(parts, "shrine"), (1, 1)


def gibbet():
    timber = M.timber(dark=True)
    iron = M.iron()
    parts = [
        geom.box("gi_post", (0.42, 0.44, 0.0), (0.10, 0.10, 1.35), timber),
        geom.box("gi_arm", (0.42, 0.44, 1.28), (0.48, 0.10, 0.10), timber),
        geom.box("gi_cage", (0.70, 0.38, 0.55), (0.22, 0.22, 0.40), iron),
    ]
    return geom.join(parts, "gibbet"), (1, 1)


def dunking_stool():
    timber = M.timber(dark=True)
    parts = [
        geom.box("ds_post", (0.30, 0.90, 0.0), (0.12, 0.12, 1.10), timber),
        geom.box("ds_beam", (0.30, 0.90, 1.05), (1.30, 0.10, 0.10), timber),
        geom.box("ds_seat", (1.20, 0.78, 0.35), (0.40, 0.36, 0.08), timber),
    ]
    return geom.join(parts, "dunking_stool"), (2, 2)


def stretching_rack():
    timber = M.timber(dark=True)
    parts = [
        geom.box("sr_frame", (0.25, 0.55, 0.0), (1.50, 0.90, 0.12), timber),
        geom.box("sr_roller_a", (0.30, 0.62, 0.12), (0.16, 0.76, 0.16), timber),
        geom.box("sr_roller_b", (1.54, 0.62, 0.12), (0.16, 0.76, 0.16), timber),
    ]
    return geom.join(parts, "stretching_rack"), (2, 2)


def dungeon():
    stone = M.castle_stone()
    dark = M.iron()
    parts = [
        geom.box("du_body", (0.10, 0.12, 0.0), (1.80, 1.76, 0.95), stone),
        geom.box("du_grate", (0.70, 0.06, 0.10), (0.60, 0.10, 0.55), dark),
        geom.box("du_step", (0.55, -0.08, 0.0), (0.90, 0.22, 0.12), stone),
    ]
    return geom.join(parts, "dungeon"), (2, 2)


def burning_stake():
    timber = M.timber(dark=True)
    fire = M.cloth("StakeFire", colour=(0.85, 0.35, 0.08))
    parts = [
        geom.box("bs_post", (0.45, 0.45, 0.0), (0.10, 0.10, 1.20), timber),
        geom.box("bs_pyre", (0.22, 0.22, 0.0), (0.56, 0.56, 0.22), timber),
        geom.cone("bs_flame", (0.50, 0.50, 0.22), 0.20, 0.40, fire),
    ]
    return geom.join(parts, "burning_stake"), (1, 1)


REGISTRY.update({
    "stairs": stairs,
    "moat": moat,
    "killing_pit": killing_pit,
    "lookout_tower": lookout_tower,
    "fletcher": fletcher,
    "poleturner": poleturner,
    "blacksmith": blacksmith,
    "tanner": tanner,
    "armourer": armourer,
    "armoury": armoury,
    "mercenary_post": mercenary_post,
    "chapel": chapel,
    "church": church,
    "cathedral": cathedral,
    "well": well,
    "apothecary": apothecary,
    "garden": garden,
    "statue": statue,
    "gallows": gallows,
    "stocks": stocks,
    "round_tower": round_tower,
    "perimeter_turret": perimeter_turret,
    "drawbridge": drawbridge,
    "oil_smelter": oil_smelter,
    "oil_pot": oil_pot,
    "water_pot": water_pot,
    "engineers_guild": engineers_guild,
    "tunnelers_guild": tunnelers_guild,
    "stables": stables,
    "dog_cage": dog_cage,
    "maypole": maypole,
    "dancing_bear": dancing_bear,
    "pond": pond,
    "shrine": shrine,
    "gibbet": gibbet,
    "dunking_stool": dunking_stool,
    "stretching_rack": stretching_rack,
    "dungeon": dungeon,
    "burning_stake": burning_stake,
})

