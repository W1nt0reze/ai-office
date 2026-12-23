[Setup]
AppId=AI-Office-Windows
AppName=AI Office
AppVersion=0.2.0
DefaultDirName={localappdata}\Programs\AI Office
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
OutputDir=..\output
OutputBaseFilename=AI-Office-Setup
UninstallDisplayIcon={app}\AI-Office.exe
Compression=lzma
SolidCompression=yes
WizardStyle=modern
[Languages]
Name: "ru"; MessagesFile: "compiler:Languages\Russian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
[Files]
Source: "..\work\desktop\AI-Office\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{userprograms}\AI Office"; Filename: "{app}\AI-Office.exe"
Name: "{userdesktop}\AI Office"; Filename: "{app}\AI-Office.exe"; Tasks: desktopicon
[Tasks]
Name: desktopicon; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked
[Run]
Filename: "{app}\AI-Office.exe"; Description: "{cm:LaunchProgram,AI Office}"; Flags: nowait postinstall skipifsilent
