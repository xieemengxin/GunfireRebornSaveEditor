require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local cl_item = GMP.importModule("cl_item")
local members = inspect.getmembers(cl_item)
-- print(GMP.toString(members))
-- local oGame = Utils.getGame()
-- print(GMP.toString(inspect.getmembers(oGame)))
-- print(GMP.toString(inspect.getmembers(oGame.m_WarMgr)))
-- print(GMP.toString(inspect.getmembers(oGame.m_ResMgr)))


local CreateTempSig = inspect.signature(cl_item.CreateTemp)
print('CreateTemp' .. GMP.toString(CreateTempSig))

-- CreateTemp(oGame, iItemSID, dData=None)
