require("Utils")
local heroId = 268437481
local iSID = 1402
local iGrade = 10
local inscriptionList = GMP.buildValue("[i,i,i,i,i,i]",13051,4820,4849,4904,4865,4819)
local m_Enhance = GMP.buildValue("{i:{s:(i,i)}}",13804,"AttSpeed",3000,0)
Utils.addWeapon(heroId,iSID,iGrade,inscriptionList,m_Enhance)

