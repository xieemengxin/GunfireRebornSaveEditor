--  m_HeroSidePetCon
-- 分析
require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local members = inspect.getmembers(Master1.m_HeroSidePetCon)
--- print(GMP.toString(members))

local AddHeroSidePetSig = inspect.signature(Master1.m_HeroSidePetCon.AddHeroSidePet)
print(GMP.toString(AddHeroSidePetSig))
-- (oPet, sReason='')

