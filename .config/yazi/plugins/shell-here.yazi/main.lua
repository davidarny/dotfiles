---@since 26.5.6

-- Open a shell in the hovered directory (the current one when a file is
-- hovered): in a tmux popup over yazi when yazi runs inside tmux, as the `yz`
-- function starts it, otherwise in place of yazi until the shell exits.

local target = ya.sync(function()
	local hovered = cx.active.current.hovered
	return tostring(hovered and hovered.cha.is_dir and hovered.url or cx.active.current.cwd)
end)

local function entry()
	local dir = target()
	if os.getenv("TMUX") then
		Command("tmux"):arg({ "display-popup", "-E", "-w", "80%", "-h", "80%", "-d", dir }):status()
	else
		ya.emit("shell", { 'exec "$SHELL"', block = true, cwd = dir })
	end
end

return { entry = entry }
