-- Dice 分析
require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local members = inspect.getmembers(Master1)
print(GMP.toString(members))