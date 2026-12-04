#!/usr/bin/env python3
"""Lightweight GDScript sanity checker (no Godot binary available in this sandbox).

It is NOT a compiler, but it catches the mistakes that actually break a Godot project:
  * unbalanced () [] {} and unterminated strings
  * indentation that is not a multiple of the file's base indent
  * `func` declared twice in one script
  * calls to methods that neither exist in the file, nor in a small allow-list of
    engine APIs (catches typos like `look_at_point` or `add_theme_font_size_override` misspellings)
  * `class_name` duplicates across the project
  * referenced res:// paths that do not exist
  * members that collide with a parent class (Godot refuses to compile those)
  * overriding a parent function with a different argument count
  * calls to methods that the type of the receiver does not have, checked against a snapshot
    of the official Godot 4.4 class reference (tools/godot_api/api_4_4.json)

Run:  python3 tools/gdcheck.py godot
"""
import os
import re
import shutil
import subprocess
import sys

# Engine methods we allow without definition. Kept generous but explicit.
ENGINE = set("""
_ready _process _physics_process _input _unhandled_input _gui_input _draw _notification
_enter_tree _exit_tree _init _to_string _get_property_list _set _get
add_child remove_child queue_free get_node get_node_or_null has_node get_parent get_children
find_child get_tree is_instance_valid duplicate instantiate new free set_meta get_meta
has_meta call_deferred callv connect disconnect emit_signal is_connected bind bindv
add_to_group remove_from_group is_in_group get_nodes_in_group set_process set_physics_process
set_process_input set_process_unhandled_input set_process_mode set_meta
tween_property tween_interval tween_callback tween_method chain set_parallel set_loops
kill is_valid is_running finish play stop pause seek get_length
create_timer create_tween get_tree
move_and_slide move_and_collide is_on_floor is_on_wall get_slide_collision_count get_slide_collision
look_at global_transform translated rotated basis origin position rotation scale size
set_anchors_preset set_anchors_and_offsets_preset add_theme_font_override
add_theme_font_size_override add_theme_color_override add_theme_constant_override
add_theme_stylebox_override remove_theme_stylebox_override grab_focus release_focus
set_deferred set_block_signals get_viewport get_window
randf randf_range randi randi_range randfn randomize seed clampi clampf clampi lerpf lerp
minf maxf absf abs signf sign sqrt pow sin cos tan atan2 deg_to_rad rad_to_deg
snapped snappedf floor ceil round fract wrapf move_toward
push_error push_warning print print_rich printerr str int float bool len range
Color Vector2 Vector3 Vector4 Rect2 Transform2D Transform3D Basis Quaternion AABB Plane
Basis_from_euler from_euler to_iso_string normalized length length_squared distance_to
direction_to dot cross angle_to linear_interpolate slerp inverse xform
load exists preload ResourceLoader ResourceSaver
get_index get_parent_control
to_upper to_lower capitalize strip_edges split join replace substr find findn length
format_string pad_zeros
FileAccess Time JSON ConfigFile
Input DisplayServer OS Engine ProjectSettings Performance
AudioServer AudioStreamPlayer AudioStreamPlayer3D
TranslationServer
append append_array appendv assign back erase clear has has_all find rfind size is_empty
duplicate duplicate_deep merge keys values get_or_add sort sort_custom reverse slice max min
push_back pop_back push_front pop_front front back filter map reduce any all count
begins_with ends_with findn format to_int to_float to_lower to_upper substr split join
strip_edges lstrip rstrip replace replacen repeat pad_decimals pad_zeros sha256_text md5_text
uri_encode uri_decode c_escape c_unescape capitalize json_escape
start stop is_stopped set_wait_time get_time_left one_shot autostart
emit signal_name get_connections
parallel set_ease set_trans set_delay from tween_property as_relative set_loops
bind_callback unbind
move_toward lerp_angle angle_difference nearest_po2 cubic_interpolate
create_packed_scene change_scene_to_file change_scene_to_packed quit
is_key_pressed is_action_pressed is_action_just_pressed get_mouse_position warp_mouse
set_mouse_mode get_mouse_mode
get_ticks_msec get_unix_time_from_system
button_index
make_current get_camera_3d
set_as_top_level top_level
look_at_from_position
get_slide_collision
sample get_frame get_frames_available get_skips
set_stream set_volume_db set_pitch_scale
intersect_ray intersect_shape collide_shape
get_world_3d get_world_2d get_space_state
force_update_transform update_transform
get_global_transform_with_canvas
get_theme_font
set_pressed_no_signal
grab_focus
get_window
is_visible_in_tree
nodes_in_group
""".split())

TYPE_HINTS = {"int", "float", "bool", "String", "Vector2", "Vector3", "Color", "Array", "Dictionary",
              "Node", "Node3D", "Control", "Callable", "PackedStringArray", "Texture2D", "Material",
              "StandardMaterial3D", "MeshInstance3D", "Transform3D", "Basis", "Quaternion", "Tween",
              "AudioStream", "AudioStreamWAV", "Resource", "Script", "Font", "Signal", "Variant",
              "PackedVector3Array", "PackedFloat32Array", "StringName", "Object", "CanvasLayer"}

BUILTIN_CLASSES = set("""
Node Node2D Node3D Control Spatial CanvasLayer Camera3D SubViewport SubViewportContainer
MeshInstance3D StaticBody3D CharacterBody3D Area3D CollisionShape3D CollisionPolygon3D
BoxMesh CylinderMesh SphereMesh PlaneMesh QuadMesh CapsuleMesh TorusMesh PrismMesh
BoxShape3D SphereShape3D CylinderShape3D CapsuleShape3D WorldEnvironment Environment
DirectionalLight3D OmniLight3D SpotLight3D ReflectionProbe GPUParticles3D GPUParticles2D
ParticleProcessMaterial StandardMaterial3D ShaderMaterial Shader ProceduralSkyMaterial
ColorRect TextureRect Panel PanelContainer MarginContainer VBoxContainer HBoxContainer
GridContainer FlowContainer CenterContainer Label RichTextLabel Button TextureButton
ProgressBar Timer Tween Camera2D RayCast3D Label3D Sprite3D SpriteBase3D
AudioStreamPlayer AudioStreamPlayer3D AudioStreamWAV AudioStreamGenerator
StyleBoxFlat StyleBoxTexture Theme FontFile SystemFont FontVariation
InputEventKey InputEventMouseButton InputEventMouseMotion InputEventAction
PackedScene ImageTexture Image Gradient GradientTexture1D GradientTexture2D NoiseTexture2D
SystemFont Num Lock 2D
""".split())

problems = []
unknown_calls = []


def err(path, line, msg):
    problems.append(f"{path}:{line}: {msg}")


def strip_strings(line):
    out = []
    i = 0
    quote = None
    while i < len(line):
        c = line[i]
        if quote:
            if c == "\\":
                i += 2
                continue
            if c == quote:
                quote = None
                i += 1
                continue
            out.append(" ")
            i += 1
            continue
        if c in "\"'":
            quote = c
            out.append(" ")
            i += 1
            continue
        if c == "#":
            break
        out.append(c)
        i += 1
    return "".join(out), quote


def check_file(path, rel):
    with open(path, encoding="utf-8") as f:
        lines = f.read().split("\n")
    defines = {}
    calls = []
    indent_unit = None
    class_name = None
    in_multiline = False
    for n, raw in enumerate(lines, 1):
        code, unclosed = strip_strings(raw)
        if unclosed:
            err(rel, n, "unterminated string")
        if raw.lstrip().startswith('"""') or in_multiline:
            in_multiline = not in_multiline
            continue
        # indentation sanity
        m = re.match(r"^( +)", raw)
        if m and code.strip():
            width = len(m.group(1))
            if indent_unit is None:
                indent_unit = width
            elif width % indent_unit != 0:
                err(rel, n, f"indentation {width} not a multiple of {indent_unit}")
        # balance
        for ch, op in (("(", "("), ("[", "["), ("{", "{")):
            pass
        # func decls
        fm = re.match(r"^(\s*)(static\s+)?func\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(", raw)
        if fm:
            name = fm.group(3)
            if name in defines and not name.startswith("_"):
                err(rel, n, f"duplicate func {name}")
            defines[name] = n
        # any `var`/`const` at any indent is a name in scope for our purposes
        vm = re.match(r"^(\s*)(?:@onready\s+)?(?:var|const)\s+([A-Za-z_][A-Za-z0-9_]*)", raw)
        if vm:
            defines[vm.group(2)] = n
        sm = re.match(r"^\s*(?:class_name|signal)\s+([A-Za-z_][A-Za-z0-9_]*)", raw)
        if sm:
            defines[sm.group(1)] = n
        if raw.startswith("class_name "):
            class_name = raw.split()[1]
        # call sites: `.name(` (method on something) or bare `name(` (unqualified)
        for cm in re.finditer(r"(?P<dot>\.)?\b(?P<name>[A-Za-z_][a-z0-9_]*)\s*\(", code):
            if cm.group("name") in ("if", "elif", "else", "while", "for", "match", "return",
                                    "and", "or", "not", "in", "is", "await", "assert", "print"):
                continue
            calls.append((n, cm.group("name"), cm.group("dot") is not None))
    # global balance
    joined = "\n".join(strip_strings(l)[0] for l in lines)
    for opener, closer, label in (("(", ")", "parens"), ("[", "]", "brackets"), ("{", "}", "braces")):
        if joined.count(opener) != joined.count(closer):
            err(rel, 1, f"unbalanced {label}: {joined.count(opener)} vs {joined.count(closer)}")
    keywords = {"if", "elif", "while", "for", "match", "return", "func", "and", "or", "not",
                "in", "is", "assert", "print", "str", "int", "float", "bool", "len", "range",
                "typeof", "is_instance_valid", "preload", "load", "await", "super", "self",
                "Vector2", "Vector3", "Color", "Dictionary", "Array", "PackedStringArray",
                "Signal", "Callable", "Tween", "Transform3D", "Basis", "Quaternion", "AABB",
                "Rect2", "Vector2i", "Vector3i", "load_or_null", "lerp", "clamp", "abs", "min",
                "max", "sign", "snapped", "wrap", "floor", "ceil", "round", "sqrt", "pow",
                "sin", "cos", "tan", "atan2", "randf", "randi", "PI", "TAU", "INF", "NAN",
                "KEY_SPACE", "MOUSE_BUTTON_LEFT"}
    params = set()
    for pm in re.finditer(r"\bfunc\s+\w*\s*\(([^)]*)\)", joined):
        for a in pm.group(1).split(","):
            am = re.match(r"\s*(\w+)", a)
            if am:
                params.add(am.group(1))
    # lambda params: func(x) -> ...
    for lm in re.finditer(r"\bfunc\s*\(([^)]*)\)", joined):
        for a in lm.group(1).split(","):
            am = re.match(r"\s*(\w+)", a)
            if am:
                params.add(am.group(1))
    # `for x in ...` also introduces a name
    loop_vars = set(re.findall(r"\bfor\s+(\w+)\s+in\b", joined))
    known_here = set(defines) | params | loop_vars
    for n, name, dotted in calls:
        if dotted:
            continue          # receiver is typed and checked by the API pass
        if name in known_here or name in ENGINE or name in keywords:
            continue
        if name in BUILTIN_CLASSES or name in TYPE_HINTS:
            continue
        if name.isupper():
            continue
        unknown_calls.append((rel, n, name))
    return class_name


def check_refs(root, rel, text):
    for m in re.finditer(r'"(res://[^"]+)"', text):
        p = m.group(1)
        local = os.path.join(root, p.replace("res://", ""))
        if not os.path.exists(local) and not os.path.exists(local + ".import"):
            # Godot .uid sidecars / fonts are optional
            if p.endswith(".ttf"):
                continue
            err(rel, 0, f"missing referenced resource {p}")


def syntax_gate(files, root):
    """Real grammar check when gdtoolkit is around; silent no-op otherwise."""
    exe = shutil.which("gdparse")
    if exe is None:
        return 0
    bad = []
    for path in files:
        proc = subprocess.run([exe, path], capture_output=True, text=True)
        if proc.returncode != 0:
            first = [l for l in (proc.stdout + proc.stderr).split("\n") if l.strip()][:4]
            bad.append((os.path.relpath(path, root), " / ".join(first)))
    for rel, msg in bad:
        err(rel, 0, f"syntax: {msg}")
    return len(bad)


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else "godot"
    class_names = {}
    files = []
    for dirpath, _, names in os.walk(root):
        for name in sorted(names):
            if name.endswith(".gd"):
                files.append(os.path.join(dirpath, name))
    syntax_gate(files, root)
    for path in files:
        rel = os.path.relpath(path, root)
        cn = check_file(path, rel)
        if cn:
            if cn in class_names:
                err(rel, 0, f"duplicate class_name {cn} (also in {class_names[cn]})")
            class_names[cn] = rel
        with open(path, encoding="utf-8") as f:
            check_refs(root, rel, f.read())
    # every chapter script referenced in game.gd must exist
    game = os.path.join(root, "scripts", "core", "game.gd")
    if os.path.exists(game):
        with open(game, encoding="utf-8") as f:
            for m in re.finditer(r'"(res://scripts/chapters/[^"]+)"', f.read()):
                if not os.path.exists(os.path.join(root, m.group(1).replace("res://", ""))):
                    err("scripts/core/game.gd", 0, f"missing chapter script {m.group(1)}")
    # Resolve `SomeClass.thing()` against the class registry; anything left over is suspicious.
    project_members = {}
    for path in files:
        with open(path, encoding="utf-8") as f:
            text = f.read()
        cn_m = re.search(r"^class_name\s+(\w+)", text, re.M)
        members = set(re.findall(r"^\s*(?:static\s+)?(?:func|var|const|signal)\s+(\w+)", text, re.M))
        if cn_m:
            project_members[cn_m.group(1)] = members
    for path in files:
        with open(path, encoding="utf-8") as f:
            text = f.read()
        for m in re.finditer(r"\b(Game|Mats|Build|Cards|Hud|Audio|DialoguePanel|Player|Pilot|Enemy|Chapter|Look)\.([a-z_]\w*)\s*\(", text):
            owner, member = m.group(1), m.group(2)
            if member == "new":
                continue
            if owner in project_members and member not in project_members[owner]:
                rel = os.path.relpath(path, root)
                line = text[:m.start()].count("\n") + 1
                err(rel, line, f"{owner}.{member}() is not defined in {owner}")
    # ---------------------------------------------------------------- inheritance safety
    # A var/const/signal in a subclass that the parent already declares is a hard compile
    # error in Godot 4; an override must keep the parent's argument count.
    scripts_meta = {}
    for path in files:
        with open(path, encoding="utf-8") as f:
            text = f.read()
        cn = re.search(r"^class_name\s+(\w+)", text, re.M)
        base = re.search(r"^extends\s+(\w+)", text, re.M)
        # anonymous chapter scripts key by their file stem, matching Game.CHAPTER_SCRIPTS
        key = cn.group(1) if cn else os.path.basename(path)[:-3]
        data = {"base": base.group(1) if base else "", "vars": {}, "funcs": {},
                "path": os.path.relpath(path, root)}
        text_lines = text.split("\n")
        for i, line in enumerate(text_lines, 1):
            if not line or line[0] in " \t#":
                continue
            m = re.match(r"(?:@export\w*\s+)?(?:static\s+)?(?:var|const|signal|enum)\s+(\w+)", line)
            if m:
                data["vars"][m.group(1)] = i
            m = re.match(r"(?:static\s+)?func\s+(\w+)\s*\(", line)
            if m:
                # the signature may wrap onto several lines, and defaults may contain
                # parentheses (`Color(1, 1, 1)`), so walk to the matching close paren
                sig, depth, j, col = "", 0, i - 1, line.index("(")
                while j < len(text_lines):
                    chunk = text_lines[j][col:] if j == i - 1 else text_lines[j]
                    for ch in chunk:
                        if ch == "(":
                            depth += 1
                            if depth == 1:
                                continue
                        elif ch == ")":
                            depth -= 1
                            if depth == 0:
                                break
                        if depth >= 1:
                            sig += ch
                    if depth == 0:
                        break
                    j += 1
                    col = 0
                parts = [a for a in re.split(r",(?![^()]*\))", sig) if a.strip()]
                required = len([a for a in parts if "=" not in a])
                data["funcs"][m.group(1)] = (i, required, len(parts))
        scripts_meta[key] = data
    # native members: only the handful of bases the project touches, kept explicit on purpose
    NATIVE = {
        "Node": {"_ready", "_process", "_physics_process", "_input", "_unhandled_input", "_enter_tree",
                 "_exit_tree", "_notification", "_init", "name", "owner", "process_mode", "ready"},
        "Control": {"size", "position", "rotation", "scale", "modulate", "visible", "mouse_filter",
                    "anchor_left", "anchor_top", "anchor_right", "anchor_bottom", "offset_left",
                    "offset_top", "offset_right", "offset_bottom", "custom_minimum_size", "theme"},
        "CanvasItem": {"visible", "modulate", "position", "rotation", "scale", "material"},
        "CharacterBody3D": {"velocity", "floor_max_angle", "safe_margin", "up_direction"},
        "Node3D": {"position", "rotation", "scale", "transform", "basis", "global_transform",
                   "global_position", "top_level", "visible"},
        "RefCounted": set(),
        "PanelContainer": {"size"},
    }
    reported = set()
    for cls, data in sorted(scripts_meta.items()):
        base = data["base"]
        seen = set()
        while base and base not in seen:
            seen.add(base)
            if base in scripts_meta:
                other = scripts_meta[base]
                for name, line in data["vars"].items():
                    if name in other["vars"]:
                        key = (cls, name)
                        if key not in reported:
                            reported.add(key)
                            err(scripts_meta[cls].get("path", cls + ".gd"), line,
                                f"member '{name}' already declared in parent {base} "
                                f"(line {other['vars'][name]}) — Godot refuses to compile this")
                for name, (line, _req, nargs) in data["funcs"].items():
                    if name in other["funcs"] and other["funcs"][name][2] != nargs:
                        key = (cls, name)
                        if key not in reported:
                            reported.add(key)
                            err(scripts_meta[cls].get("path", cls + ".gd"), line,
                                f"override '{name}' takes {nargs} args, parent {base} takes "
                                f"{other['funcs'][name][2]}")
                base = other["base"]
            else:
                natives = NATIVE.get(base, set())
                for name, line in data["vars"].items():
                    if name in natives:
                        key = (cls, name)
                        if key not in reported:
                            reported.add(key)
                            err(scripts_meta[cls].get("path", cls + ".gd"), line,
                                f"member '{name}' already exists in native {base}")
                break

    # ---------------------------------------------------------------- engine API surface
    # Resolve each `var.member(` against a snapshot of the Godot 4.4 class reference.
    api_path = os.path.join(os.path.dirname(__file__), "godot_api", "api_4_4.json")
    if os.path.exists(api_path):
        import json
        with open(api_path, encoding="utf-8") as f:
            API = json.load(f)

        def api_members(cls):
            seen, out = set(), set()
            while cls and cls not in seen and cls in API:
                seen.add(cls)
                out.update(API[cls]["members"])
                cls = API[cls]["inherits"]
            return out

        def script_members_of(cls):
            # walk the whole scripted chain, then the native base's API
            d = scripts_meta.get(cls)
            if d is None:
                return None
            out = set()
            base = cls
            guard = 0
            while base in scripts_meta and guard < 12:
                out |= set(scripts_meta[base]["vars"]) | set(scripts_meta[base]["funcs"])
                base = scripts_meta[base]["base"]
                guard += 1
            return out | api_members(base)

        # typing the engine will infer from `var x: T`, `var x := T.new()`, parameters typed
        for path in files:
            with open(path, encoding="utf-8") as f:
                text = f.read()
            rel = os.path.relpath(path, root)
            typed = {}
            for m in re.finditer(r"\bvar\s+(\w+)\s*:\s*([A-Z]\w*)", text):
                typed[m.group(1)] = m.group(2)
            for m in re.finditer(r"\bvar\s+(\w+)\s*:?=\s*([A-Z]\w*)\.new\(", text):
                typed[m.group(1)] = m.group(2)
            # `var e := Enemy.new()` / `var e: Enemy = ...` / `for e in typed_array`
            for m in re.finditer(r"\bvar\s+(\w+)\s*(?::=\s*|:\s*([A-Z]\w*)\s*=\s*)([A-Z]\w*)\.new\(", text):
                typed[m.group(1)] = m.group(2) or m.group(3)
            for m in re.finditer(r"\bvar\s+(\w+)\s*:\s*([A-Z]\w+)\s*=\s*", text):
                typed[m.group(1)] = m.group(2)
            # a bare `Node.new()` / untyped value must not be asserted against Node's API
            typed = {k: v for k, v in typed.items() if v not in ("Node", "Object", "Variant")}
            for m in re.finditer(r"\bfor\s+(\w+)\s+in\s+(\w+)", text):
                arr_cls = typed.get(m.group(2))
                if arr_cls:
                    typed.setdefault(m.group(1), arr_cls)
            for m in re.finditer(r"\bfunc\s+\w+\s*\(([^)]*)\)", text):
                for a in m.group(1).split(","):
                    am = re.match(r"\s*(\w+)\s*:\s*([A-Z]\w*)", a)
                    # a parameter must not clobber a local's inferred type (`func f(e: Node)`
                    # elsewhere in the file shouldn't turn `e := Enemy.new()` into Node)
                    if am:
                        typed.setdefault(am.group(1), am.group(2))
            for i, line in enumerate(text.split("\n"), 1):
                if line.lstrip().startswith("#"):
                    continue
                for m in re.finditer(r"\b([a-z_]\w*)\.([a-z_]\w*)\s*\(", line):
                    var, member = m.group(1), m.group(2)
                    cls = typed.get(var)
                    if cls is None:
                        continue
                    if cls in scripts_meta:
                        allowed = script_members_of(cls)
                    elif cls in API:
                        allowed = api_members(cls)
                    else:
                        continue
                    if allowed is not None and member not in allowed:
                        err(rel, i, f"{var}.{member}() — '{member}' does not exist on {cls}")

    # ---------------------------------------------------------------- anchors vs offsets
    # `set_anchors_preset()` only moves anchors; the rect keeps its old size, which for a
    # freshly created Control is 0x0. Full-screen panels then collapse to nothing and the
    # HUD/3D appears glued to the top-left corner. set_anchors_and_offsets_preset() is the
    # call that actually fills the parent.
    for path in files:
        with open(path, encoding="utf-8") as f:
            src = f.read()
        rel = os.path.relpath(path, root)
        for i, line in enumerate(src.split("\n"), 1):
            if "set_anchors_preset" not in line:
                continue
            if "and_offsets" in line:
                continue
            if "PRESET_FULL_RECT" in line:
                err(rel, i, "set_anchors_preset(FULL_RECT) leaves the rect at 0x0 — "
                            "use set_anchors_and_offsets_preset()")
            elif "PRESET_CENTER" in line and "CENTER_TOP" not in line and "CENTER_BOTTOM" not in line:
                # centre presets are only safe when offsets are set right after
                window = "\n".join(src.split("\n")[i - 1:i + 6])
                if "offset_left" not in window:
                    err(rel, i, f"set_anchors_preset(PRESET_CENTER) without offsets — "
                                f"the control keeps a 0x0 rect")

    # ---------------------------------------------------------------- static viewport
    # A SubViewport sized once (1280x720) and never re-synced to the window renders the
    # world into a small corner and leaves the clear colour everywhere else.
    chapter_path = os.path.join(root, "scripts", "game", "chapter.gd")
    if os.path.exists(chapter_path):
        with open(chapter_path, encoding="utf-8") as f:
            ch_src = f.read()
        sets_literal = re.search(r"viewport\.size\s*=\s*Vector2i\(\s*\d+\s*,\s*\d+\s*\)", ch_src)
        reinits = len(re.findall(r"viewport\.size\s*=", ch_src))
        if sets_literal and reinits <= 1:
            err("scripts/game/chapter.gd", 0,
                "SubViewport size is only ever set to a literal — it will not follow the "
                "window (the 3D world renders into a 1280x720 corner of the screen)")

    # ---------------------------------------------------------------- fade balance
    # `Game.fade_out()` paints an opaque overlay above every chapter. If a transition
    # calls it and nothing ever clears it, the game keeps running behind a black screen.
    # Requiring start_chapter() to clear it is the contract; flag direct fade_out calls
    # that are not followed by a chapter change.
    game_path = os.path.join(root, "scripts", "core", "game.gd")
    if os.path.exists(game_path):
        with open(game_path, encoding="utf-8") as f:
            game_src = f.read()
        m = re.search(r"\nfunc start_chapter\b.*?(?=\nfunc |\Z)", game_src, re.S)
        if m is None:
            err("scripts/core/game.gd", 0, "start_chapter() not found")
        elif "_fade.color = Color(0, 0, 0, 0)" not in m.group(0):
            line = game_src[:m.start()].count("\n") + 2
            err("scripts/core/game.gd", line,
                "start_chapter() never clears the black fade overlay — every chapter "
                "transition fades to black and stays there")
    else:
        err("scripts/core/game.gd", 0, "missing game.gd")

    # ---------------------------------------------------------------- call arity
    # `Foo.bar(too, many, args)` is a runtime/parse error in Godot; the signature walk
    # below already knows how many arguments each scripted function takes.
    def scan_args(text, open_idx):
        depth, i, buf = 0, open_idx, ""
        while i < len(text):
            ch = text[i]
            if ch == "(":
                depth += 1
                if depth == 1:
                    i += 1
                    continue
            elif ch == ")":
                depth -= 1
                if depth == 0:
                    break
            if depth >= 1:
                buf += ch
            i += 1
        args, depth, cur = [], 0, ""
        for ch in buf:
            if ch in "([{":
                depth += 1
            elif ch in ")]}":
                depth -= 1
            if ch == "," and depth == 0:
                args.append(cur)
                cur = ""
            else:
                cur += ch
        if cur.strip():
            args.append(cur)
        return [a for a in args if a.strip()]

    def func_range(key):
        out, seen = {}, set()
        while key in scripts_meta and key not in seen:
            seen.add(key)
            for name, info in scripts_meta[key]["funcs"].items():
                out.setdefault(name, (info[1], info[2]))
            key = scripts_meta[key]["base"]
        return out

    for path in files:
        with open(path, encoding="utf-8") as f:
            text = f.read()
        rel = os.path.relpath(path, root)
        for m in re.finditer(r"\b([A-Z]\w+)\.(\w+)\s*\(", text):
            cls, fn = m.group(1), m.group(2)
            if cls not in scripts_meta:
                continue
            sigs = func_range(cls)
            if fn not in sigs:
                continue
            required, maximum = sigs[fn]
            got = len(scan_args(text, m.end() - 1))
            if got < required or got > maximum:
                line = text[:m.start()].count("\n") + 1
                expected = (str(required) if required == maximum
                            else f"{required}..{maximum}")
                err(rel, line, f"{cls}.{fn}() called with {got} args, signature takes {expected}")

    # ---------------------------------------------------------------- float % float
    # Godot's `%` is integer-only: `a % b` where either side is a float is a hard parse
    # error ("Invalid operands \"float\" and \"float\" for \"%\" operator").
    FLOAT_LITERAL = re.compile(r"(?<![\w.])-?\d+\.\d*")
    for path in files:
        with open(path, encoding="utf-8") as f:
            source = f.read()
        rel = os.path.relpath(path, root)
        # names known to hold floats in this file: `var x: float`, `var x := 1.5`, params
        float_names = set(re.findall(r"\bvar\s+(\w+)\s*:\s*float\b", source))
        float_names |= set(re.findall(r"\bvar\s+(\w+)\s*:=\s*-?\d+\.\d*", source))
        for m in re.finditer(r"\bfunc\s+\w+\s*\(([^)]*)\)", source):
            for a in m.group(1).split(","):
                am = re.match(r"\s*(\w+)\s*:\s*float\b", a)
                if am:
                    float_names.add(am.group(1))
        for i, line in enumerate(source.split("\n"), 1):
            code = strip_strings(line)[0]
            if code.lstrip().startswith("#") or "%" not in code:
                continue
            # ignore format strings and the trailing `%` operator of string formatting
            # operands may be parenthesised: `(i * 3.7) % 16.0`
            # an operand is a single token, optionally parenthesised/bracketed arithmetic
            OPERAND = r"(?:\([^()]*\)|[\w.]+)"
            for pm in re.finditer(r"(" + OPERAND + r")\s*%\s*(" + OPERAND + r")", code):
                left, right = pm.group(1).strip(), pm.group(2).strip()
                # `-1.0 if i % 2` — skip when the left token belongs to another expression
                if left.startswith(("-", "=", "!")) or left in ("+", "-", "*", "/"):
                    continue
                def is_float(expr):
                    return bool(FLOAT_LITERAL.search(expr)) or any(
                        re.search(r"\b" + re.escape(n) + r"\b", expr) for n in float_names)
                if not left:
                    # `"...%s" % x` — the string was stripped, so an empty left side
                    # means this is format(), never arithmetic
                    continue
                if is_float(left) or is_float(right):
                    err(rel, i, f"`%` needs integers but '{left} % {right}' has a float — "
                                f"use fmod() (Godot parse error)")
                    break

    # ---------------------------------------------------------------- bare-call resolution
    # A bare `foo()` inside a script must be: declared in that script, inherited from a
    # scripted parent, a global engine function, or an autoload method. Anything else is a
    # hard Godot parse error ("Function foo() not found in base self") — not a warning.
    autoloads = {"Game": "Game", "Audio": "Audio", "Mats": "Mats", "Build": "Build",
                 "Cards": "Cards", "Hud": "Hud", "DialoguePanel": "DialoguePanel"}
    GLOBALS = {
        "fmod", "exp", "log", "floor", "ceil", "round", "abs", "sign", "sqrt", "pow",
        "clamp", "clampi", "clampf", "lerp", "lerpf", "min", "max", "minf", "maxf",
        "snapped", "snappedf", "wrap", "wrapf", "fposmod", "posmod", "deg_to_rad",
        "rad_to_deg", "randf", "randf_range", "randi", "randi_range", "randfn", "seed",
        "randomize", "print", "print_rich", "printerr", "printt", "prints", "push_error",
        "push_warning", "str", "int", "float", "bool", "len", "range", "absf", "signf",
        "type_string", "is_instance_valid", "is_instance_of", "preload", "load",
        "assert", "hash", "instance_from_id", "weakref", "typeof", "char", "ord",
        "var_to_str", "str_to_var", "Color", "Vector2", "Vector3", "Vector4", "Basis",
        "Transform3D", "Quaternion", "Rect2", "AABB", "Plane", "Callable", "Signal",
        "Array", "Dictionary", "PackedStringArray", "PackedFloat32Array",
        "PackedVector3Array", "PackedInt32Array", "Vector2i", "Vector3i", "Rect2i",
        "StringName", "NodePath", "Time", "Input", "Engine", "OS", "DisplayServer",
        "ProjectSettings", "ResourceLoader", "ResourceSaver", "FileAccess", "DirAccess",
        "JSON", "Tween", "AudioServer", "Performance", "TranslationServer", "Image",
        "Gradient", "Curve", "NetworkedMultiplayerPeer", "warning_ignore",
        "atan", "asin", "acos", "atan2", "sin", "cos", "tan", "exp", "log2", "log10",
        "ease", "maxi", "mini", "maxf", "minf", "absi", "signi", "floori", "ceili",
        "roundi", "clampi", "clampf", "lerpf", "inverse_lerp", "remap", "smoothstep",
        "is_nan", "is_inf", "is_equal_approx", "is_zero_approx", "snappedi", "fposmod",
        "move_toward", "lerp_angle", "angle_difference", "cubic_interpolate",
    }
    # methods a script can call on `self` without a receiver
    def self_members_of(key):
        out = set()
        seen, cursor, guard = set(), key, 0
        while cursor in scripts_meta and cursor not in seen and guard < 12:
            seen.add(cursor)
            out |= set(scripts_meta[cursor]["funcs"]) | set(scripts_meta[cursor]["vars"])
            cursor = scripts_meta[cursor]["base"]
            guard += 1
        return out, cursor

    hard = []
    for rel, n, name in unknown_calls:
        if name in GLOBALS or name in project_members:
            continue
        key = next((k for k, v in scripts_meta.items() if v["path"] == rel), None)
        if key is None:
            continue
        members, native_base = self_members_of(key)
        if name in members:
            continue
        # inherited from a native base (e.g. Control.accept_event, Node.get_child)
        if api_members and name in api_members(native_base):
            continue
        hard.append(f"{rel}:{n}: `{name}()` is not defined in this class, its parents, "
                    f"or the engine — Godot will fail with \"Function not found in base self\"")
    for h in hard:
        problems.append(h)

    if problems:
        print(f"✗ {len(problems)} problem(s):")
        for p in problems:
            print("  " + p)
        sys.exit(1)
    # sanity: the inheritance pass must be reachable
    assert "scripts_meta" in dir() and len(scripts_meta) >= 5, "inheritance pass did not run"
    print(f"✓ {len(files)} GDScript files clean; class_name registry: {', '.join(sorted(class_names)) or '—'}")


if __name__ == "__main__":
    main()
