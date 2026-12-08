GuGuMod 插件（UnityExplorer-master/src）2026-08-27 在 Mac 上用 dotnet 10 SDK 编译，配置 BIE_Cpp_CoreCLR，0 错误。
改动：src/UI/Panels/GMProPanel.cs —— InputField characterLimit=0；执行时发文件完整内容；下拉框收 *.py。
部署：把 dll（和 pdb）覆盖到 <游戏目录>\BepInEx\plugins\GuGuMod.BepInEx.IL2CPP.CoreCLR\ 里同名文件；SMB Release 目录里的旧版本没动。
GMProPanel.cs.orig_backup 是改动前的源文件。
