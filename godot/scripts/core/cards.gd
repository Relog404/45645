class_name Cards
extends RefCounted
## Full-screen UI cards: mission intro, radio lines, subtitles, tally, end title.
## Everything is built in code, so there are no .tscn files to break.

const AMBER := Color(1.0, 0.71, 0.35)
const INK := Color(0.93, 0.9, 0.84)
const DIM := Color(0.7, 0.68, 0.63)


static func mission_card(parent: Control, kicker: String, title: String, sub: String, seconds: float = 3.4) -> Control:
	var layer := Control.new()
	layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.modulate.a = 0.0
	parent.add_child(layer)

	var center := VBoxContainer.new()
	center.alignment = BoxContainer.ALIGNMENT_CENTER
	center.set_anchors_preset(Control.PRESET_CENTER)
	center.offset_left = -460
	center.offset_right = 460
	center.offset_top = -120
	center.offset_bottom = 120
	center.add_theme_constant_override("separation", 2)
	layer.add_child(center)

	var k := Game.make_label(kicker.to_upper(), 13)
	k.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	k.add_theme_color_override("font_color", AMBER)
	center.add_child(k)

	var t := Game.make_label(title, 88, true)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	center.add_child(t)

	var line := ColorRect.new()
	line.color = Color(AMBER, 0.7)
	line.custom_minimum_size = Vector2(900, 1)
	center.add_child(line)

	var s := Game.make_label(sub, 16)
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	s.add_theme_color_override("font_color", DIM)
	center.add_child(s)

	var tw := layer.create_tween()
	tw.tween_property(layer, "modulate:a", 1.0, 0.35)
	tw.tween_interval(seconds)
	tw.tween_property(layer, "modulate:a", 0.0, 0.6)
	tw.tween_callback(layer.queue_free)
	return layer


static func radio_line(parent: Control, speaker: String, text: String, seconds: float = 3.2) -> void:
	var box := PanelContainer.new()
	box.set_anchors_preset(Control.PRESET_TOP_LEFT)
	box.offset_left = 36
	box.offset_top = 150
	box.offset_right = 556
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.03, 0.04, 0.05, 0.9)
	style.border_color = Color(AMBER, 0.85)
	style.border_width_left = 3
	style.content_margin_left = 16
	style.content_margin_right = 16
	style.content_margin_top = 10
	style.content_margin_bottom = 10
	box.add_theme_stylebox_override("panel", style)
	parent.add_child(box)

	var v := VBoxContainer.new()
	box.add_child(v)
	var k := Game.make_label(speaker.to_upper(), 12)
	k.add_theme_color_override("font_color", AMBER)
	v.add_child(k)
	var b := Game.make_label(text, 15)
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	b.custom_minimum_size = Vector2(480, 0)
	v.add_child(b)

	box.modulate.a = 0.0
	Audio.play("ui", -20.0, 1.1)
	var tw := box.create_tween()
	tw.tween_property(box, "modulate:a", 1.0, 0.3)
	tw.tween_interval(seconds)
	tw.tween_property(box, "modulate:a", 0.0, 0.5)
	tw.tween_callback(box.queue_free)


static func subtitle(parent: Control, small: String, text: String, seconds: float = 3.0) -> void:
	var box := VBoxContainer.new()
	box.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	box.offset_left = -520
	box.offset_right = 520
	box.offset_top = -220
	box.offset_bottom = -80
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(box)

	var s := Game.make_label(small.to_upper(), 12)
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	s.add_theme_color_override("font_color", AMBER)
	box.add_child(s)
	var t := Game.make_label(text, 22)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(t)

	box.modulate.a = 0.0
	var tw := box.create_tween()
	tw.tween_property(box, "modulate:a", 1.0, 0.25)
	tw.tween_interval(seconds)
	tw.tween_property(box, "modulate:a", 0.0, 0.6)
	tw.tween_callback(box.queue_free)


static func letterbox(parent: Control, on: bool, bar: float = 80.0) -> void:
	var existing := parent.get_node_or_null("Letterbox")
	if on:
		if existing != null:
			return
		var lb := Control.new()
		lb.name = "Letterbox"
		lb.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		lb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		parent.add_child(lb)
		var top := ColorRect.new()
		top.color = Color(0, 0, 0, 1)
		top.set_anchors_preset(Control.PRESET_TOP_WIDE)
		top.offset_bottom = 0
		lb.add_child(top)
		var bottom := ColorRect.new()
		bottom.color = Color(0, 0, 0, 1)
		bottom.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
		bottom.offset_top = 0
		lb.add_child(bottom)
		var tw := lb.create_tween()
		tw.tween_property(top, "offset_bottom", bar, 0.5)
		tw.parallel().tween_property(bottom, "offset_top", -bar, 0.5)
	elif existing != null:
		existing.queue_free()


static func _styled_button(text: String, width: float = 280.0) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(width, 50)
	b.add_theme_font_size_override("font_size", 17)
	var f := Game.display_font()
	if f != null:
		b.add_theme_font_override("font", f)
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(1.0, 0.45, 0.16, 1.0)
	normal.content_margin_top = 10
	normal.content_margin_bottom = 10
	var hover := StyleBoxFlat.new()
	hover.bg_color = Color(1.0, 0.58, 0.3, 1.0)
	hover.content_margin_top = 10
	hover.content_margin_bottom = 10
	b.add_theme_stylebox_override("normal", normal)
	b.add_theme_stylebox_override("hover", hover)
	b.add_theme_stylebox_override("pressed", hover)
	b.add_theme_color_override("font_color", Color(0.08, 0.06, 0.04))
	return b


static func tally(parent: Control, win: bool, kills: int, headshots: int, accuracy: int, time_text: String, on_press: Callable) -> Control:
	var layer := Control.new()
	layer.name = "PreFreeLayer"
	layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.mouse_filter = Control.MOUSE_FILTER_STOP
	parent.add_child(layer)
	var bg := ColorRect.new()
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.color = Color(0.01, 0.015, 0.02, 0.84)
	layer.add_child(bg)

	var center := VBoxContainer.new()
	center.alignment = BoxContainer.ALIGNMENT_CENTER
	center.set_anchors_preset(Control.PRESET_CENTER)
	center.offset_left = -360
	center.offset_right = 360
	center.offset_top = -200
	center.offset_bottom = 200
	center.add_theme_constant_override("separation", 6)
	layer.add_child(center)

	var kick := Game.make_label("ПЕРИМЕТР УДЕРЖАН" if win else "ОПЕРАЦИЯ ПРОВАЛЕНА", 13)
	kick.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	kick.add_theme_color_override("font_color", AMBER if win else Color(1.0, 0.36, 0.26))
	center.add_child(kick)

	var title := Game.make_label("ЗАЧИСТКА ЗАВЕРШЕНА" if win else "ВЫ ВЫБЫЛИ", 44, true)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	center.add_child(title)

	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 80)
	grid.add_theme_constant_override("v_separation", 6)
	center.add_child(grid)
	for pair in [["Устранено целей", str(kills)], ["В голову", str(headshots)], ["Точность", str(accuracy) + "%"], ["Время", time_text]]:
		var a := Game.make_label(pair[0], 15)
		a.add_theme_color_override("font_color", DIM)
		grid.add_child(a)
		var b := Game.make_label(pair[1], 15)
		b.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		grid.add_child(b)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0, 14)
	center.add_child(spacer)

	var btn := _styled_button("ДАЛЬШЕ" if win else "ПОВТОРИТЬ ГЛАВУ")
	btn.pressed.connect(on_press)
	center.add_child(btn)

	layer.modulate.a = 0.0
	var tw := layer.create_tween()
	tw.tween_property(layer, "modulate:a", 1.0, 0.45)
	return layer


static func end_screen(parent: Control, on_restart: Callable) -> Control:
	var layer := Control.new()
	layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.mouse_filter = Control.MOUSE_FILTER_STOP
	parent.add_child(layer)
	var bg := ColorRect.new()
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.color = Color(0.02, 0.025, 0.03, 0.88)
	layer.add_child(bg)

	var center := VBoxContainer.new()
	center.alignment = BoxContainer.ALIGNMENT_CENTER
	center.set_anchors_preset(Control.PRESET_CENTER)
	center.offset_left = -460
	center.offset_right = 460
	center.offset_top = -260
	center.offset_bottom = 260
	center.add_theme_constant_override("separation", 4)
	layer.add_child(center)

	var kick := Game.make_label("КОНЕЦ ПРОЛОГА", 13)
	kick.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	kick.add_theme_color_override("font_color", AMBER)
	center.add_child(kick)

	var title := Game.make_label("ЧЕРЕПАХА", 108, true)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	center.add_child(title)

	var sub := Game.make_label("TESTUDO", 22)
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.add_theme_color_override("font_color", DIM)
	center.add_child(sub)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0, 26)
	center.add_child(spacer)

	var chapters := Game.make_label("1 · ПЕРИМЕТР      2 · ЧЕРЕПАХА      3 · ОТХОД      ЭПИЛОГ · США", 14)
	chapters.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	chapters.add_theme_color_override("font_color", Color(0.62, 0.6, 0.56))
	center.add_child(chapters)

	var spacer2 := Control.new()
	spacer2.custom_minimum_size = Vector2(0, 10)
	center.add_child(spacer2)

	var credits := Game.make_label("Геометрия, анимации, текстуры и звук — сгенерированы кодом.", 13)
	credits.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	credits.add_theme_color_override("font_color", Color(0.58, 0.56, 0.52))
	center.add_child(credits)

	var spacer3 := Control.new()
	spacer3.custom_minimum_size = Vector2(0, 22)
	center.add_child(spacer3)

	var btn := _styled_button("НАЧАТЬ ЗАНОВО", 300)
	btn.pressed.connect(on_restart)
	center.add_child(btn)

	layer.modulate.a = 0.0
	var tw := layer.create_tween()
	tw.tween_property(layer, "modulate:a", 1.0, 1.0)
	return layer
