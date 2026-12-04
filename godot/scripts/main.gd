extends Control
## Root scene. Game (autoload) attaches the active chapter here; Main routes mouse-motion
## to that chapter and re-captures the cursor when the user clicks back into the world.

func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _input(event: InputEvent) -> void:
	# Mouse look is routed here so no Control can swallow the motion while the cursor is locked.
	if event is InputEventMouseMotion and Input.get_mouse_mode() == Input.MOUSE_MODE_CAPTURED:
		var active: Node = Game.current
		if active != null and active.has_method("mouse_motion"):
			active.mouse_motion((event as InputEventMouseMotion).relative)
		return

	# Clicking back into the world re-captures the mouse after dialogues/pauses.
	if event is InputEventMouseButton and (event as InputEventMouseButton).pressed:
		var mb := event as InputEventMouseButton
		if mb.button_index != MOUSE_BUTTON_LEFT:
			return
		if get_viewport().gui_get_hovered_control() != null:
			return
		var current: Node = Game.current
		if current != null and current.has_method("capture_mouse") and not bool(current.get("paused")):
			var current_hud = current.get("hud")
			if not bool(current.call("is_mouse_captured")) and current_hud != null and bool(current_hud.visible):
				current.call("capture_mouse", true)
