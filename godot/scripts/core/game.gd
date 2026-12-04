extends Node
## Global game state + scene routing. Autoloaded as `Game`.
##
## Chapters live in res://scripts/chapters/. Each chapter is a Control that fills the
## screen and drives its own 3D world in a SubViewport. Only one chapter is alive at a time.

signal chapter_changed(id: String)

const CHAPTERS := ["title", "street", "testudo", "heli", "usa"]

const CHAPTER_SCRIPTS := {
	"title": "res://scripts/chapters/title_chapter.gd",
	"street": "res://scripts/chapters/street_chapter.gd",
	"testudo": "res://scripts/chapters/testudo_chapter.gd",
	"heli": "res://scripts/chapters/heli_chapter.gd",
	"usa": "res://scripts/chapters/usa_chapter.gd",
}

var chapter_id: String = ""
var current: Node = null

# Run stats shown on the tally / end cards.
var kills: int = 0
var headshots: int = 0
var shots: int = 0
var hits: int = 0
var rescued: bool = false
var best_time: float = 0.0

var master_volume: float = 0.85
var mouse_sensitivity: float = 1.0
var invert_y: bool = false

var _loading: CanvasLayer
var _main: Node = null
var _fade: ColorRect
var _loading_label: Label
var _fonts: Dictionary = {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	DirAccess.make_dir_recursive_absolute("user://")
	_make_overlay()
	_load_fonts()
	_apply_audio()
	# Defer so every autoload is ready before the first chapter builds geometry.
	call_deferred("_boot")


# --------------------------------------------------------------------------- fonts
func _load_fonts() -> void:
	# Cyrillic support: fall back to Godot's bundled system font when the file is absent.
	var candidates := {
		"display": "res://assets/fonts/Oswald-Bold.ttf",
		"ui": "res://assets/fonts/Oswald-Regular.ttf",
		"ui_bold": "res://assets/fonts/Oswald-Bold.ttf",
	}
	for key in candidates:
		var path: String = candidates[key]
		if ResourceLoader.exists(path):
			var f = load(path)
			if f is Font:
				_fonts[key] = f
				continue
		var sf := SystemFont.new()
		sf.font_names = PackedStringArray(["Oswald", "Roboto Condensed", "DejaVu Sans", "Noto Sans", "sans-serif"])
		sf.font_weight = 700 if (key == "display" or key == "ui_bold") else 400
		sf.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
		_fonts[key] = sf


func display_font() -> Font:
	return _fonts.get("display", null)


func ui_font() -> Font:
	return _fonts.get("ui", null)


func make_label(text: String, size: int = 18, use_display: bool = false) -> Label:
	var l := Label.new()
	l.text = text
	var f: Font = display_font() if use_display else ui_font()
	if f != null:
		l.add_theme_font_override("font", f)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", Color(0.93, 0.9, 0.84))
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.75))
	l.add_theme_constant_override("shadow_offset_x", 1)
	l.add_theme_constant_override("shadow_offset_y", 1)
	return l


# --------------------------------------------------------------------------- routing
func _boot() -> void:
	_main = get_tree().current_scene
	if _main == null:
		# Running with Game as a plain autoload: fall back to a bare host so nothing breaks.
		_main = Node.new()
		_main.name = "FallbackHost"
		get_tree().root.add_child(_main)
	start_chapter("title")


func start_chapter(id: String) -> void:
	if not CHAPTER_SCRIPTS.has(id):
		push_error("Unknown chapter: %s" % id)
		return
	var host: Node = _main.get_node_or_null("ChapterHost")
	if host == null:
		host = _main
	if is_instance_valid(current):
		# the chapter lives under `host`, not under the Game autoload — removing it from
		# the wrong parent raised "Node not found" every time a chapter changed
		var parent: Node = current.get_parent()
		if parent != null:
			parent.remove_child(current)
		current.queue_free()
		current = null
	var script: Script = load(CHAPTER_SCRIPTS[id])
	if script == null:
		push_error("Chapter script failed to load: %s" % CHAPTER_SCRIPTS[id])
		return
	# A previous chapter may have faded the screen to black before switching. Nothing used
	# to fade it back (only restart_run did), so every transition left a black screen.
	# Clearing it here guarantees each new chapter starts visible; chapters that want
	# their own fade call fade_in_from_black(), which paints over this.
	if _fade != null:
		_fade.color = Color(0, 0, 0, 0)
	var node: Control = script.new()
	node.name = "Chapter_" + id
	host.add_child(node)
	current = node
	chapter_id = id
	chapter_changed.emit(id)


func reset_run() -> void:
	kills = 0
	headshots = 0
	shots = 0
	hits = 0
	rescued = false


func restart_run() -> void:
	reset_run()
	await fade_out(0.5)
	start_chapter("street")
	await get_tree().create_timer(0.2).timeout
	fade_in(0.6)


# --------------------------------------------------------------------------- overlay
func _make_overlay() -> void:
	_loading = CanvasLayer.new()
	_loading.layer = 90
	add_child(_loading)
	var bg := ColorRect.new()
	bg.color = Color(0.02, 0.03, 0.04, 1.0)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_loading.add_child(bg)
	_loading_label = make_label("ЧЕРЕПАХА", 34, true)
	_loading_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	_loading_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_loading_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_loading_label.offset_left = -300
	_loading_label.offset_right = 300
	_loading_label.offset_top = -30
	_loading_label.offset_bottom = 30
	_loading.add_child(_loading_label)
	_loading.visible = false

	var fade_layer := CanvasLayer.new()
	fade_layer.layer = 95
	add_child(fade_layer)
	_fade = ColorRect.new()
	_fade.color = Color(0, 0, 0, 0)
	_fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fade_layer.add_child(_fade)


func show_loading(on: bool, text: String = "ЗАГРУЗКА") -> void:
	_loading.visible = on
	if on:
		_loading_label.text = text


func fade_out(seconds: float = 0.6) -> void:
	if _fade == null:
		return
	# a tween from a chapter that is about to be freed would die mid-fade, so the
	# overlay is driven by Game itself (PROCESS_MODE_ALWAYS)
	var tw := create_tween()
	tw.tween_property(_fade, "color:a", 1.0, seconds)
	await tw.finished


func fade_in(seconds: float = 0.6) -> void:
	if _fade == null:
		return
	var tw := create_tween()
	tw.tween_property(_fade, "color:a", 0.0, seconds)
	await tw.finished


func fade_alpha() -> float:
	## What the black overlay is currently at (0 = clear, 1 = fully black).
	return _fade.color.a if _fade != null else 0.0


func flash(color: Color = Color(1, 1, 1, 1), hold: float = 0.05, seconds: float = 0.9) -> void:
	_fade.color = color
	_fade.color.a = 1.0
	var tw := create_tween()
	tw.tween_interval(hold)
	tw.tween_property(_fade, "color:a", 0.0, seconds)
	await tw.finished


# --------------------------------------------------------------------------- audio
func _apply_audio() -> void:
	var master := AudioServer.get_bus_index("Master")
	if master >= 0:
		var db: float = -60.0 if master_volume <= 0.001 else lerpf(-40.0, 0.0, master_volume)
		AudioServer.set_bus_volume_db(master, db)
		AudioServer.set_bus_mute(master, master_volume <= 0.001)


func set_master_volume(v: float) -> void:
	master_volume = clampf(v, 0.0, 1.0)
	_apply_audio()


func capture_mouse(on: bool) -> void:
	if on:
		Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
	else:
		Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)


func accuracy_percent() -> int:
	if shots <= 0:
		return 0
	return int(round(float(hits) / float(shots) * 100.0))


func fmt_time(seconds: float) -> String:
	var total := int(maxf(0.0, seconds))
	var minutes := int(total / 60.0)
	@warning_ignore("integer_division")
	var secs := total - minutes * 60
	return "%d:%02d" % [minutes, secs]
