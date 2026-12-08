require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437488
local Master1 = Utils.getMaster(heroId)
local m_SeasonTaskMgr = Master1.m_SeasonTaskMgr
local m_SeasonTask = m_SeasonTaskMgr.m_SeasonTask
--local members = inspect.getmembers(m_SeasonTaskMgr.GetAllSeasonTaskData())
for id,task in GMP.dictItems(m_SeasonTask) do
    print(GMP.toString(task.m_Reward))
    local r = inspect.getmembers(task.m_Reward)
    print(GMP.toString(r))
end 

