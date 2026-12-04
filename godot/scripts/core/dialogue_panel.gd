class_name DialoguePanel
extends PanelContainer
## Bottom-of-screen dialogue box with speaker, typewriter text and Space/click advance.
## Mirrors the web build's flow: show() starts typing, `line_finished` fires when the text
## is fully revealed and the panel is waiting for input.

signal line_finished
signal advanced
signal choice_made(index: int)

const AMBER := Color(1.0, 0.71, 0.35)

var speaker_label: Label
var text_label: Label
var prompt_label: Label
var choices_box: VBoxContainer
var _char_timer: Timer
var _full_text: String = ""
var _revealed: int = 0
var _typing: bool = false
var _idle_timer: Timer
var _choice_buttons: Array[Button] = []
var _waiting: bool = false
var _tween: Tween

var auto_advance_seconds: float = 9.0


func _ready() -> void:
	anchor_left = 0.5
	anchor_right = 0.5
	anchor_top = 1.0
	anchor_bottom = 1.0
	offset_left = -430
	offset_right = 430
	offset_top = -215
	offset_bottom = -83
	custom_minimum_size = Vector2(860, 0)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.035, 0.045, 0.055, 0.93)
	style.border_color = Color(0.25, 0.28, 0.3, 1.0)
	style.border_width_left = 2
	style.border_width_top = 1
	style.border_width_right = 1
	style.border_width_bottom = 1
	style.content_margin_left = 24
	style.content_margin_right = 24
	style.content_margin_top = 14
	style.content_margin_bottom = 14
	add_theme_stylebox_override("panel", style)

	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 6)
	add_child(v)

	speaker_label = Game.make_label("", 13)
	speaker_label.add_theme_color_override("font_color", AMBER)
	v.add_child(speaker_label)

	text_label = Game.make_label("", 19)
	text_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	text_label.custom_minimum_size = Vector2(800, 46)
	v.add_child(text_label)

	choices_box = VBoxContainer.new()
	choices_box.add_theme_constant_override("separation", 4)
	choices_box.visible = false
	v.add_child(choices_box)

	prompt_label = Game.make_label("ПРОБЕЛ — ДАЛЬШЕ", 11)
	prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	prompt_label.add_theme_color_override("font_color", Color(0.55, 0.53, 0.49))
	v.add_child(prompt_label)

	_char_timer = Timer.new()
	_char_timer.wait_time = 0.022
	_char_timer.timeout.connect(_on_char)
	add_child(_char_timer)

	_idle_timer = Timer.new()
	_idle_timer.one_shot = true
	_idle_timer.timeout.connect(_on_idle)
	add_child(_idle_timer)

	visible = false
	modulate.a = 0.0


func show_line(speaker: String, text: String, seconds_per_line: float = 9.0) -> void:
	speaker_label.text = speaker.to_upper()
	_full_text = text
	text_label.text = ""
	_revealed = 0
	_typing = true
	_waiting = false
	auto_advance_seconds = seconds_per_line
	_clear_choices()
	prompt_label.text = ""
	visible = true
	if _tween != null and _tween.is_valid():
		_tween.kill()
	offset_top = -215
	offset_bottom = -83
	_tween = create_tween()
	_tween.tween_property(self, "modulate:a", 1.0, 0.16)
	_tween.parallel().tween_property(self, "offset_top", -201.0, 0.22).set_ease(Tween.EASE_OUT)
	_tween.parallel().tween_property(self, "offset_bottom", -69.0, 0.22).set_ease(Tween.EASE_OUT)
	_char_timer.start()
	Audio.play("ui", -22.0, 1.4)


func _on_char() -> void:
	_revealed += 1
	if _revealed >= _full_text.length():
		_finish_typing()
		return
	text_label.text = _full_text.substr(0, _revealed)
	if _revealed % 3 == 0:
		Audio.play("ui", -30.0, randf_range(1.5, 1.9))


func _finish_typing() -> void:
	_typing = false
	_char_timer.stop()
	text_label.text = _full_text
	prompt_label.text = "ПРОБЕЛ — ДАЛЬШЕ"
	_waiting = true
	_idle_timer.start(auto_advance_seconds)
	line_finished.emit()


func skip_typing() -> void:
	if _typing:
		_finish_typing()


func set_choices(options: Array) -> void:
	_clear_choices()
	prompt_label.text = "1 / 2 — ВЫБОР"
	choices_box.visible = true
	var idx := 0
	for opt in options:
		idx += 1
		var label_text: String = str(opt)
		var b := Button.new()
		b.text = "%d. %s" % [idx, label_text]
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.add_theme_font_size_override("font_size", 16)
		var f := Game.ui_font()
		if f != null:
			b.add_theme_font_override("font", f)
		b.pressed.connect(func() -> void: _pick(idx - 1))
		choices_box.add_child(b)
		_choice_buttons.append(b)
	_waiting = false
	_idle_timer.stop()


func _pick(index: int) -> void:
	_clear_choices()
	_waiting = false
	choice_made.emit(index)


func _clear_choices() -> void:
	for b in _choice_buttons:
		if is_instance_valid(b):
			b.queue_free()
	_choice_buttons.clear()
	choices_box.visible = false


func _on_idle() -> void:
	if _waiting:
		advance()


func advance() -> void:
	if _typing:
		_finish_typing()
		return
	if not _waiting:
		return
	_waiting = false
	_idle_timer.stop()
	advanced.emit()


func has_choices() -> bool:
	return _choice_buttons.size() > 0


func close() -> void:
	_char_timer.stop()
	_idle_timer.stop()
	_waiting = false
	_typing = false
	_clear_choices()
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	_tween.tween_property(self, "modulate:a", 0.0, 0.2)
	_tween.tween_callback(func() -> void: visible = false)


func _unhandled_input(event: InputEvent) -> void:
	if not visible:
		return
	if event is InputEventKey and event.pressed and not event.echo:
		var k: int = (event as InputEventKey).keycode
		if k == KEY_SPACE or k == KEY_ENTER or k == KEY_E or k == KEY_F:
			accept_event()
			advance()
		elif has_choices() and k >= KEY_1 and k <= KEY_4:
			var i: int = k - KEY_1
			if i < _choice_buttons.size():
				accept_event()
				_pick(i)
	elif event is InputEventMouseButton and (event as InputEventMouseButton).pressed:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			accept_event()
			advance()
