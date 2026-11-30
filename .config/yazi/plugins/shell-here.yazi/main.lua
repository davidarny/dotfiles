---@since 26.5.6

-- Open a shell in the hovered directory (the current one when a file is
-- hovered) without leaving yazi: a floating pane in Rex, a tmux popup when yazi
-- runs inside tmux (as the `yz` function starts it outside Rex), otherwise in
-- place of yazi until the shell exits.

local target = ya.sync(function()
	local hovered = cx.active.current.hovered
	return tostring(hovered and hovered.cha.is_dir and hovered.url or cx.active.current.cwd)
end)

local function json_string(s)
	return '"' .. s:gsub('[%c"\\]', function(c)
		return string.format("\\u%04x", c:byte())
	end) .. '"'
end

local function rex_float(block, dir)
	local request = '{"bounds":[0.1,0.1,0.8,0.8],"focus":true,"layout":{"block":{'
		.. '"flavor":"com.superlogical.terminal.shell","options":{"cwd":'
		.. json_string(dir)
		.. "}}}}"
	-- Rex terminals may lack the CLI on PATH; REX_BIN_DIR always points at it.
	local bin = os.getenv("REX_BIN_DIR")
	for _, rex in ipairs { "rex", bin and bin .. "/rex" } do
		local output = Command(rex):arg({ "api", "call", "-s", block, "session.new_layer", request }):output()
		if output and output.status.success then
			return true
		end
	end
	return false
end

local function entry()
	local dir = target()
	local block = os.getenv("REX_BLOCK")
	if block and rex_float(block, dir) then
		return
	end

	if os.getenv("TMUX") then
		Command("tmux"):arg({ "display-popup", "-E", "-w", "80%", "-h", "80%", "-d", dir }):status()
	else
		ya.emit("shell", { 'exec "$SHELL"', block = true, cwd = dir })
	end
end

return { entry = entry }
