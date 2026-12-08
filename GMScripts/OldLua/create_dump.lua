require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437481
local Master1 = Utils.getMaster(heroId)
local m_Game = Master1.m_Game
local members = inspect.getmembers(Master1.m_WandCon)
local AddWandAbilitysig = inspect.signature(Master1.m_WandCon.AddWandAbility)
print(GMP.toString(AddWandAbilitysig))
local wand = Master1.m_WandCon.GetCurWand()
print(GMP.toString(inspect.getmembers(wand)))
print(GMP.toString(Master1.m_WandCon.GetCurWandData()))
