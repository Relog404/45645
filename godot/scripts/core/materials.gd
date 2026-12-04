class_name Mats
extends RefCounted
## Shared material factory. Textures come from res://assets/textures/ (generated), so every
## surface in the game is textured rather than flat-coloured.

const TEX_DIR := "res://assets/textures/"

static var _cache: Dictionary = {}


static func tex(file_name: String) -> Texture2D:
	if _cache.has(file_name):
		return _cache[file_name]
	var path := TEX_DIR + file_name
	if not ResourceLoader.exists(path):
		push_warning("Missing texture: " + path)
		_cache[file_name] = null
		return null
	var t: Texture2D = load(path)
	_cache[file_name] = t
	return t


static func _finish(m: StandardMaterial3D, file_name: String, uv_scale: float) -> StandardMaterial3D:
	var t := tex(file_name)
	if t != null:
		m.albedo_texture = t
		m.uv1_scale = Vector3(uv_scale, uv_scale, uv_scale)
	m.roughness = 0.9
	m.metallic = 0.0
	return m


static func surface(file_name: String, uv_scale: float = 1.0, tint: Color = Color(1, 1, 1)) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	_finish(m, file_name, uv_scale)
	m.albedo_color = tint
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m


static func metal(file_name: String = "metal.png", uv_scale: float = 2.0, tint: Color = Color(1, 1, 1)) -> StandardMaterial3D:
	var m := surface(file_name, uv_scale, tint)
	m.metallic = 0.85
	m.roughness = 0.38
	return m


static func emissive(color: Color, energy: float = 2.4) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.emission_enabled = true
	m.emission = color
	m.emission_energy_multiplier = energy
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return m


static func glow_sprite(file_name: String, color: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	var t := tex(file_name)
	if t != null:
		m.albedo_texture = t
	m.albedo_color = color
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.billboard_keep_scale = true
	m.no_depth_test = false
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


static func unshaded_album(file_name: String, color: Color, uv_scale: float = 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	var t := tex(file_name)
	if t != null:
		m.albedo_texture = t
	m.albedo_color = color
	m.uv1_scale = Vector3(uv_scale, uv_scale, 1.0)
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return m


static func clear() -> void:
	_cache.clear()
