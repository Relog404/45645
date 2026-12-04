class_name Hud
extends Control
## First-person HUD: vitals, ammo, objective, hints, killfeed, damage vignette.
## No crosshair on purpose: aiming is diegetic (weapon + head follow).

const AMBER := Color(1.0, 0.71, 0.35)
const DIM := Color(0.72, 0.69, 0.63)
const GREEN := Color(0.49, 0.88, 0.54)
const RED := Color(1.0, 0.28, 0.18)
const INK := Color(0.93, 0.9, 0.84)

var objective_label: Label
var mission_label: Label
var timer_label: Label
var hp_label: Label
var hp_value: Label
var hp_bar: ProgressBar
var stance_label: Label
var ammo_label: Label
var ammo_reserve: Label
var weapon_label: Label
var hint_box: PanelContainer
var hitmarker_label: Label
var hint_label: Label
var killfeed: VBoxContainer
var vignette: ColorRect
var _last_mag: int = -1
var _last_reserve: int = -1
var _hint_tween: Tween
var _vig_tween: Tween
var _hp_tween: Tween
var _last_hp: float = -1.0


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE

	vignette = ColorRect.new()
	vignette.color = Color(0.85, 0.1, 0.05, 0.0)
	vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(vignette)
	vignette.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	_build_objective()
	_build_top_right()
	_build_vitals()
	_build_ammo()
	_build_hint()
	_build_killfeed()
	_build_hitmarker()


func _build_objective() -> void:
	var box := VBoxContainer.new()
	box.position = Vector2(28, 22)
	box.add_theme_constant_override("separation", 2)
	add_child(box)
	var tag := Game.make_label("ЗАДАЧА", 12)
	tag.add_theme_color_override("font_color", AMBER)
	box.add_child(tag)
	objective_label = Game.make_label("", 19)
	objective_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	objective_label.custom_minimum_size = Vector2(520, 0)
	box.add_child(objective_label)


func _build_top_right() -> void:
	var box := VBoxContainer.new()
	box.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	box.offset_left = -330
	box.offset_top = 22
	box.offset_right = -28
	box.add_theme_constant_override("separation", 0)
	add_child(box)
	mission_label = Game.make_label("", 12)
	mission_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	mission_label.add_theme_color_override("font_color", AMBER)
	box.add_child(mission_label)
	timer_label = Game.make_label("0:00", 24, true)
	timer_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	box.add_child(timer_label)


func _build_vitals() -> void:
	var box := VBoxContainer.new()
	box.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	box.offset_left = 28
	box.offset_bottom = -24
	box.offset_top = -92
	box.offset_right = 300
	box.add_theme_constant_override("separation", 2)
	add_child(box)

	var row := HBoxContainer.new()
	box.add_child(row)
	hp_label = Game.make_label("СОСТОЯНИЕ", 11)
	hp_label.add_theme_color_override("font_color", DIM)
	row.add_child(hp_label)
	hp_value = Game.make_label("100", 13)
	hp_value.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	hp_value.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(hp_value)

	hp_bar = ProgressBar.new()
	hp_bar.max_value = 100.0
	hp_bar.value = 100.0
	hp_bar.show_percentage = false
	hp_bar.custom_minimum_size = Vector2(240, 7)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(1, 1, 1, 0.08)
	var fg := StyleBoxFlat.new()
	fg.bg_color = GREEN
	hp_bar.add_theme_stylebox_override("background", bg)
	hp_bar.add_theme_stylebox_override("fill", fg)
	box.add_child(hp_bar)

	stance_label = Game.make_label("СТОЯ", 11)
	stance_label.add_theme_color_override("font_color", DIM)
	box.add_child(stance_label)


func _build_ammo() -> void:
	var box := VBoxContainer.new()
	box.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	box.offset_left = -240
	box.offset_top = -112
	box.offset_right = -28
	box.offset_bottom = -24
	box.alignment = BoxContainer.ALIGNMENT_END
	box.add_theme_constant_override("separation", -4)
	add_child(box)

	weapon_label = Game.make_label("AK-74M · АВТО", 11)
	weapon_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	weapon_label.add_theme_color_override("font_color", AMBER)
	box.add_child(weapon_label)
	ammo_label = Game.make_label("30", 44, true)
	ammo_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	box.add_child(ammo_label)
	ammo_reserve = Game.make_label("/ 120", 13)
	ammo_reserve.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	ammo_reserve.add_theme_color_override("font_color", DIM)
	box.add_child(ammo_reserve)


func _build_hint() -> void:
	hint_box = PanelContainer.new()
	hint_box.set_anchors_preset(Control.PRESET_CENTER_TOP)
	hint_box.offset_left = -280
	hint_box.offset_right = 280
	hint_box.offset_top = 84
	hint_box.offset_bottom = 150
	hint_box.modulate.a = 0.0
	hint_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.04, 0.05, 0.06, 0.88)
	style.border_color = Color(AMBER, 0.55)
	style.border_width_left = 3
	style.content_margin_left = 16
	style.content_margin_right = 16
	style.content_margin_top = 9
	style.content_margin_bottom = 9
	hint_box.add_theme_stylebox_override("panel", style)
	add_child(hint_box)
	hint_label = Game.make_label("", 15)
	hint_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint_box.add_child(hint_label)


func _build_killfeed() -> void:
	killfeed = VBoxContainer.new()
	killfeed.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	killfeed.offset_left = -340
	killfeed.offset_top = 96
	killfeed.offset_right = -28
	killfeed.alignment = BoxContainer.ALIGNMENT_BEGIN
	killfeed.add_theme_constant_override("separation", 2)
	killfeed.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(killfeed)


func _build_hitmarker() -> void:
	hitmarker_label = Game.make_label("×", 26)
	hitmarker_label.set_anchors_preset(Control.PRESET_CENTER)
	hitmarker_label.offset_left = -14
	hitmarker_label.offset_top = -16
	hitmarker_label.modulate.a = 0.0
	hitmarker_label.add_theme_color_override("font_color", INK)
	hitmarker_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hitmarker_label)


# --------------------------------------------------------------------------- api
func set_mission(text: String) -> void:
	mission_label.text = text.to_upper()


func set_objective(text: String) -> void:
	objective_label.text = text
	objective_label.add_theme_color_override("font_color", INK)


func complete_objective(text: String) -> void:
	objective_label.text = "✓ " + text
	objective_label.add_theme_color_override("font_color", GREEN)


func set_hp(hp: float, max_hp: float = 100.0) -> void:
	# guard on the *value* only — an early `set_hp()` from the chapter used to be
	# swallowed here and the bar kept whatever the first update left it at
	if absf(hp - _last_hp) < 0.5 and _last_hp >= 0.0 and hp_bar.value > 0.0:
		return
	_last_hp = hp
	var k: float = clampf(hp / max_hp, 0.0, 1.0)
	hp_value.text = str(int(round(hp)))
	var col: Color = RED if k < 0.35 else GREEN
	hp_value.add_theme_color_override("font_color", RED if k < 0.35 else INK)
	var fg := StyleBoxFlat.new()
	fg.bg_color = col
	hp_bar.add_theme_stylebox_override("fill", fg)
	if _hp_tween != null and _hp_tween.is_valid():
		_hp_tween.kill()
	_hp_tween = create_tween()
	_hp_tween.tween_property(hp_bar, "value", hp / max_hp * 100.0, 0.25)


func set_stance(text: String) -> void:
	stance_label.text = text


func set_weapon_info(weapon: String, mode: String = "АВТО") -> void:
	weapon_label.text = weapon + " · " + mode


func hit_marker(headshot: bool = false) -> void:
	hitmarker_label.text = "×" if not headshot else "✖"
	hitmarker_label.add_theme_color_override("font_color", AMBER if headshot else INK)
	hitmarker_label.modulate.a = 1.0
	var tw := create_tween()
	tw.tween_property(hitmarker_label, "modulate:a", 0.0, 0.22)


func set_ammo(mag: int, reserve: int, weapon: String, mode: String = "АВТО") -> void:
	if mag == _last_mag and reserve == _last_reserve:
		return
	_last_mag = mag
	_last_reserve = reserve
	ammo_label.text = str(mag)
	ammo_label.add_theme_color_override("font_color", RED if mag <= 5 else INK)
	ammo_reserve.text = "/ " + str(reserve)
	weapon_label.text = weapon + " · " + mode


func tick_timer(seconds: float) -> void:
	timer_label.text = Game.fmt_time(seconds)


func hint(text: String, seconds: float = 4.0) -> void:
	hint_label.text = text
	if _hint_tween != null and _hint_tween.is_valid():
		_hint_tween.kill()
	_hint_tween = create_tween()
	_hint_tween.tween_property(hint_box, "modulate:a", 1.0, 0.18)
	if seconds > 0.0:
		_hint_tween.tween_interval(seconds)
		_hint_tween.tween_property(hint_box, "modulate:a", 0.0, 0.45)


func clear_hint() -> void:
	if _hint_tween != null and _hint_tween.is_valid():
		_hint_tween.kill()
	var tw := create_tween()
	tw.tween_property(hint_box, "modulate:a", 0.0, 0.25)


func damage_flash(strength: float = 0.4) -> void:
	if _vig_tween != null and _vig_tween.is_valid():
		_vig_tween.kill()
	vignette.color = Color(0.85, 0.1, 0.05, clampf(strength, 0.0, 0.7))
	_vig_tween = create_tween()
	_vig_tween.tween_property(vignette, "color:a", 0.0, 0.6)


func add_kill(text: String) -> void:
	var l := Game.make_label(text, 13)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	l.add_theme_color_override("font_color", AMBER)
	killfeed.add_child(l)
	while killfeed.get_child_count() > 5:
		var first := killfeed.get_child(0)
		killfeed.remove_child(first)
		first.queue_free()
	var tw := create_tween()
	tw.tween_interval(3.2)
	tw.tween_property(l, "modulate:a", 0.0, 0.6)
	tw.tween_callback(l.queue_free)
