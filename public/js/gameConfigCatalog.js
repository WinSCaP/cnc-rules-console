/**
 * Complete game configuration INI catalog (REDALERT.INI, SUN.INI, RA2.INI, RA2MD.INI,
 * ddraw.ini, and Generals/Zero Hour Options.ini) — resolutions, windowed/borderless modes,
 * graphics, audio, controls, and multiplayer defaults.
 *
 * Shared by both backend (server.mjs) and frontend (gameConfigView.js).
 */

export const RESOLUTION_PRESETS = [
  { label: '640×480', w: 640, h: 480, tag: 'Classic' },
  { label: '800×600', w: 800, h: 600, tag: '4:3' },
  { label: '1024×768', w: 1024, h: 768, tag: '4:3' },
  { label: '1280×720', w: 1280, h: 720, tag: '720p' },
  { label: '1280×800', w: 1280, h: 800, tag: 'Deck' },
  { label: '1366×768', w: 1366, h: 768, tag: 'Laptop' },
  { label: '1600×900', w: 1600, h: 900, tag: '16:9' },
  { label: '1920×1080', w: 1920, h: 1080, tag: '1080p' },
  { label: '2560×1440', w: 2560, h: 1440, tag: '1440p' },
  { label: '3840×2160', w: 3840, h: 2160, tag: '4K' },
];

const DDRAW_GROUPS = [
  {
    id: 'display',
    title: 'Display Mode & Scaling ([ddraw])',
    section: 'ddraw',
    fields: [
      { key: 'width', label: 'Width (0 = Desktop)', type: 'number', min: 0, max: 7680, step: 1, desc: 'Output window/fullscreen width in pixels (0 uses desktop width).' },
      { key: 'height', label: 'Height (0 = Desktop)', type: 'number', min: 0, max: 4320, step: 1, desc: 'Output window/fullscreen height in pixels (0 uses desktop height).' },
      { key: 'fullscreen', label: 'Fullscreen', type: 'bool_tf', desc: 'Stretch to full screen. Combine with windowed=true for Borderless Fullscreen.' },
      { key: 'windowed', label: 'Windowed Mode', type: 'bool_tf', desc: 'Run inside a window instead of exclusive fullscreen.' },
      { key: 'border', label: 'Window Border / Titlebar', type: 'bool_tf', desc: 'Show titlebar & frame in windowed mode (false = borderless).' },
      { key: 'resizable', label: 'Resizable Window', type: 'bool_tf', desc: 'Allow dragging window edges to resize.' },
      { key: 'maintas', label: 'Maintain Aspect Ratio', type: 'bool_tf', desc: 'Prevent widescreen stretching (adds pillarboxes if needed).' },
      { key: 'boxing', label: 'Integer Scaling (Boxing)', type: 'bool_tf', desc: 'Pixel-perfect integer scaling without blur.' },
      { key: 'posX', label: 'Window Pos X (-32000=Center)', type: 'number', step: 10, desc: 'Window horizontal offset (-32000 centers automatically).' },
      { key: 'posY', label: 'Window Pos Y (-32000=Center)', type: 'number', step: 10, desc: 'Window vertical offset (-32000 centers automatically).' },
    ],
  },
  {
    id: 'renderer',
    title: 'Renderer, FPS & Compatibility ([ddraw])',
    section: 'ddraw',
    fields: [
      { key: 'renderer', label: 'Graphics Renderer', type: 'select', options: ['auto', 'opengl', 'direct3d9', 'gdi'], desc: 'Rendering backend (opengl or direct3d9 recommended for modern GPUs).' },
      { key: 'vsync', label: 'VSync', type: 'bool_tf', desc: 'Synchronize frames to monitor refresh rate (eliminates tearing).' },
      { key: 'maxfps', label: 'Max FPS (-1 = Monitor)', type: 'number', min: -1, max: 300, step: 1, desc: 'Cap framerate (-1 = match screen refresh, 60 = classic cap).' },
      { key: 'shader', label: 'Upscaling Shader', type: 'text', placeholder: 'Shaders\\cubic-catmull-rom.glsl', desc: 'Optional GLSL upscaling shader path (requires OpenGL renderer).' },
      { key: 'singlecpu', label: 'Single CPU Affinity', type: 'bool_tf', desc: 'Pin game to 1 CPU core (fixes classic Westwood multi-core crashes/speedups).' },
      { key: 'noactivateapp', label: 'Prevent Alt-Tab Freeze', type: 'bool_tf', desc: 'Keep rendering smoothly when switching windows.' },
      { key: 'vhack', label: 'RA1/TS/RA2 Video Hack', type: 'bool_tf', desc: 'Helps classic Westwood games scale menus and cutscenes cleanly.' },
      { key: 'adjmouse', label: 'Adjust Mouse Sensitivity', type: 'bool_tf', desc: 'Scale cursor speed to match upscaled resolution.' },
      { key: 'handlemouse', label: 'Handle Mouse Internally', type: 'bool_tf', desc: 'Fix mouse confinement and cursor alignment in windowed mode.' },
      { key: 'devmode', label: 'Dev Mode (No Cursor Lock)', type: 'bool_tf', desc: 'Keep cursor unlocked outside the game window.' },
      { key: 'nonexclusive', label: 'Non-Exclusive Mode', type: 'bool_tf', desc: 'Avoid exclusive fullscreen capture (better for overlays/streaming).' },
    ],
  },
];

const DDRAW_TEMPLATE = [
  '; cnc-ddraw configuration — works with Red Alert 1, Tiberian Sun, Red Alert 2 & Yuri\'s Revenge',
  '[ddraw]',
  'width=1920',
  'height=1080',
  'fullscreen=true',
  'windowed=true',
  'border=false',
  'resizable=true',
  'maintas=true',
  'boxing=false',
  'renderer=auto',
  'vsync=true',
  'maxfps=-1',
  'singlecpu=true',
  'noactivateapp=true',
  'adjmouse=true',
  'handlemouse=true',
  'vhack=false',
  'devmode=false',
  'nonexclusive=true',
  'posX=-32000',
  'posY=-32000',
  '',
].join('\r\n');

const RA1_CONFIG_GROUPS = [
  {
    id: 'video',
    title: 'Display & Windowed Mode ([Video] — CnCNet / PortableRA / Patched RA95)',
    section: 'Video',
    fields: [
      { key: 'Width', label: 'Screen Width', type: 'number', min: 640, max: 7680, step: 1, desc: 'Horizontal resolution in pixels (classic default: 640, modern: 1280–1920).' },
      { key: 'Height', label: 'Screen Height', type: 'number', min: 400, max: 4320, step: 1, desc: 'Vertical resolution in pixels (classic default: 400/480, modern: 720–1080).' },
      { key: 'Windowed', label: 'Windowed Mode', type: 'bool_yn', desc: 'Run in windowed mode (supported by CnCNet/RA95 patches & cnc-ddraw).' },
      { key: 'StretchToScreen', label: 'Stretch to Screen', type: 'bool_yn', desc: 'Scale game image to fill the display.' },
      { key: 'MaintainAspectRatio', label: 'Maintain Aspect Ratio', type: 'bool_yn', desc: 'Preserve 4:3 / native proportions without horizontal stretching.' },
      { key: 'BackBufferInVideoMemory', label: 'BackBuffer in VRAM', type: 'bool_yn', desc: 'Set to "no" if menus or scrolling stutter on Windows 10/11.' },
    ],
  },
  {
    id: 'options',
    title: 'Gameplay, Speed & Audio ([Options])',
    section: 'Options',
    fields: [
      { key: 'GameSpeed', label: 'Game Speed (0=Fastest, 6=Slowest)', type: 'number', min: 0, max: 6, step: 1, desc: 'Simulation speed slider (0 = fastest, 3 = normal, 6 = slowest).' },
      { key: 'ScrollRate', label: 'Scroll Rate (0=Fastest, 6=Slowest)', type: 'number', min: 0, max: 6, step: 1, desc: 'Map edge scrolling speed (0 = fastest).' },
      { key: 'Difficulty', label: 'Difficulty (0=Easy, 1=Normal, 2=Hard)', type: 'select', options: ['0', '1', '2'], desc: 'Default campaign/skirmish difficulty.' },
      { key: 'DetailLevel', label: 'Detail Level (0=Low, 2=High)', type: 'select', options: ['0', '1', '2'], desc: 'Visual detail quality.' },
      { key: 'Volume', label: 'SFX Volume (0.0–1.0)', type: 'number', min: 0, max: 1, step: 0.05, desc: 'Sound effects volume.' },
      { key: 'ScoreVolume', label: 'Music Volume (0.0–1.0)', type: 'number', min: 0, max: 1, step: 0.05, desc: 'Frank Klepacki soundtrack volume.' },
      { key: 'AutoScroll', label: 'Auto Scroll', type: 'bool_yn', desc: 'Scroll map automatically when cursor touches screen edge.' },
      { key: 'ScoreRepeats', label: 'Repeat Music Track', type: 'bool_yn', desc: 'Loop the currently playing soundtrack song.' },
      { key: 'ScoreShuffles', label: 'Shuffle Soundtrack', type: 'bool_yn', desc: 'Randomize music playlist order.' },
      { key: 'SlowPalette', label: 'Slow Palette', type: 'bool_yn', desc: 'Use slower palette fades (compatibility flag).' },
      { key: 'HardwareFPU', label: 'Hardware FPU', type: 'bool_yn', desc: 'Use hardware floating-point instructions.' },
    ],
  },
  {
    id: 'intro',
    title: 'Startup & Intro ([Intro])',
    section: 'Intro',
    fields: [
      { key: 'PlayIntro', label: 'Play Intro Movie', type: 'bool_yn', desc: 'Play opening FMV cutscene on launch (set "no" for instant startup).' },
    ],
  },
  {
    id: 'multiplayer',
    title: 'Skirmish & Multiplayer Defaults ([MultiPlayer])',
    section: 'MultiPlayer',
    fields: [
      { key: 'Handle', label: 'Player Name', type: 'text', desc: 'Default commander name in skirmish/LAN lobbies.' },
      { key: 'Credits', label: 'Starting Credits', type: 'number', min: 1000, max: 50000, step: 500, desc: 'Default skirmish starting funds.' },
      { key: 'UnitCount', label: 'Starting Units', type: 'number', min: 0, max: 50, step: 1, desc: 'Default starting unit count.' },
      { key: 'TechLevel', label: 'Tech Level (1–10)', type: 'number', min: 1, max: 10, step: 1, desc: 'Maximum skirmish tech tier.' },
      { key: 'Bases', label: 'Bases Enabled', type: 'bool_yn', desc: 'Start skirmish with an MCV/base.' },
      { key: 'Crates', label: 'Crates Enabled', type: 'bool_yn', desc: 'Spawn random crates during skirmish.' },
      { key: 'OreRegenerates', label: 'Ore Regenerates', type: 'bool_yn', desc: 'Allow ore mines and fields to regrow.' },
      { key: 'AIPlayers', label: 'AI Opponents', type: 'number', min: 0, max: 7, step: 1, desc: 'Default number of AI skirmish enemies.' },
    ],
  },
];

const RA1_TEMPLATE = [
  '[Intro]',
  'PlayIntro=no',
  '',
  '[Video]',
  'Width=1280',
  'Height=720',
  'Windowed=yes',
  'StretchToScreen=yes',
  'MaintainAspectRatio=yes',
  'BackBufferInVideoMemory=no',
  '',
  '[Options]',
  'GameSpeed=2',
  'ScrollRate=2',
  'Volume=0.75',
  'ScoreVolume=0.65',
  'Difficulty=1',
  'DetailLevel=2',
  'AutoScroll=yes',
  'ScoreRepeats=no',
  'ScoreShuffles=yes',
  '',
  '[MultiPlayer]',
  'Handle=Commander',
  'Credits=10000',
  'UnitCount=5',
  'TechLevel=10',
  'Bases=yes',
  'Crates=yes',
  'OreRegenerates=yes',
  'AIPlayers=3',
  '',
].join('\r\n');

function buildTsRa2Groups(isTs) {
  return [
    {
      id: 'video',
      title: 'Display, Resolution & Windowed Mode ([Video])',
      section: 'Video',
      fields: [
        { key: 'ScreenWidth', label: 'Screen Width', type: 'number', min: 640, max: 7680, step: 1, desc: 'Horizontal game resolution in pixels (e.g. 1280, 1600, 1920).' },
        { key: 'ScreenHeight', label: 'Screen Height', type: 'number', min: 480, max: 4320, step: 1, desc: 'Vertical game resolution in pixels (e.g. 720, 900, 1080).' },
        { key: 'AllowHiResModes', label: 'Allow Hi-Res Modes', type: 'bool_yn', desc: 'Unlock high resolutions (>1024×768) in the in-game options menu!' },
        { key: 'Windowed', label: 'Windowed Mode', type: 'bool_yn', desc: 'Enable windowed rendering (pair with -win launch flag or cnc-ddraw).' },
        { key: 'NoWindowFrame', label: 'Borderless (No Window Frame)', type: 'bool_yn', desc: 'Remove window titlebar/borders (CnCNet / TS-Patches / cnc-ddraw).' },
        { key: 'VideoBackBuffer', label: 'Video BackBuffer (Fix Lag)', type: 'bool_yn', desc: 'Set to "no" to fix black screens, menu lag, and slow scrolling on Windows 10/11 & Proton!' },
        ...(isTs
          ? [{ key: 'ScreenBits', label: 'Color Depth (Bits)', type: 'select', options: ['16', '32'], desc: 'Display color depth (16-bit classic default).' }]
          : [{ key: 'AllowVRAMSidebar', label: 'Allow VRAM Sidebar', type: 'bool_yn', desc: 'Set to "no" if the sidebar flickers or freezes on modern GPUs.' }]),
        { key: 'StretchMovies', label: 'Stretch Cutscenes', type: 'bool_yn', desc: 'Stretch FMV movies to fill high-resolution screens.' },
      ],
    },
    {
      id: 'options',
      title: 'Gameplay, Controls & UI ([Options])',
      section: 'Options',
      fields: [
        { key: 'GameSpeed', label: 'Game Speed (0=Fastest, 6=Slowest)', type: 'number', min: 0, max: 6, step: 1, desc: 'In-game simulation speed (0 = fastest, 1 = fast, 2 = medium).' },
        { key: 'ScrollRate', label: 'Scroll Rate (0=Fastest, 6=Slowest)', type: 'number', min: 0, max: 6, step: 1, desc: 'Camera scrolling speed.' },
        { key: 'ScrollMethod', label: 'Scroll Method (0=Classic, 1=Drag)', type: 'select', options: ['0', '1'], desc: 'Right-click map scroll behavior.' },
        { key: 'AutoScroll', label: 'Edge Auto-Scroll', type: 'bool_yn', desc: 'Scroll map when cursor reaches screen edge.' },
        { key: 'DetailLevel', label: 'Detail Level (0=Low, 2=High)', type: 'select', options: ['0', '1', '2'], desc: 'Visual effects and animation quality.' },
        { key: 'Difficulty', label: 'Difficulty (0=Easy, 1=Normal, 2=Hard)', type: 'select', options: ['0', '1', '2'], desc: 'Default campaign difficulty.' },
        { key: 'ToolTips', label: 'Tooltips', type: 'bool_yn', desc: 'Show unit/building hover tooltips.' },
        { key: 'UnitActionLines', label: 'Unit Action Lines', type: 'bool_yn', desc: 'Draw rally/move/attack target lines.' },
        { key: 'ShowHidden', label: 'Show Hidden Units', type: 'bool_yn', desc: 'Highlight units hidden behind skyscrapers/terrain.' },
        { key: 'SidebarSide', label: 'Sidebar Position (0=Left, 1=Right)', type: 'select', options: ['0', '1'], desc: 'Which edge displays the command sidebar.' },
      ],
    },
    {
      id: 'audio',
      title: 'Audio & Soundtrack ([Audio])',
      section: 'Audio',
      fields: [
        { key: 'SoundVolume', label: 'SFX Volume (0.0–1.0)', type: 'number', min: 0, max: 1, step: 0.05, desc: 'Sound effects level.' },
        { key: 'VoiceVolume', label: 'EVA / Unit Voices (0.0–1.0)', type: 'number', min: 0, max: 1, step: 0.05, desc: 'Unit speech & EVA announcements.' },
        { key: 'ScoreVolume', label: 'Music Volume (0.0–1.0)', type: 'number', min: 0, max: 1, step: 0.05, desc: 'In-game music volume.' },
        { key: 'InGameMusic', label: 'In-Game Music', type: 'bool_yn', desc: 'Play music during battles.' },
        { key: 'IsScoreRepeat', label: 'Repeat Track', type: 'bool_yn', desc: 'Loop current soundtrack track.' },
        { key: 'IsScoreShuffle', label: 'Shuffle Music', type: 'bool_yn', desc: 'Randomize playlist order.' },
        { key: 'SoundLatency', label: 'Sound Latency', type: 'number', min: 0, max: 10, step: 1, desc: 'Audio buffer latency.' },
      ],
    },
    {
      id: 'intro',
      title: 'Intro Movie ([Intro])',
      section: 'Intro',
      fields: [
        { key: 'Play', label: 'Play Intro Movie', type: 'bool_yn', desc: 'Play startup movie on launch (set "no" to boot straight to main menu).' },
      ],
    },
    {
      id: 'multiplayer',
      title: 'Skirmish & Multiplayer Defaults ([MultiPlayer])',
      section: 'MultiPlayer',
      fields: [
        { key: 'Handle', label: 'Player Name', type: 'text', desc: 'Default commander handle.' },
        { key: 'Credits', label: 'Starting Credits', type: 'number', min: 1000, max: 50000, step: 500, desc: 'Default skirmish funds.' },
        { key: 'UnitCount', label: 'Starting Units', type: 'number', min: 0, max: 50, step: 1, desc: 'Default starting units.' },
        { key: 'TechLevel', label: 'Tech Level (1–10)', type: 'number', min: 1, max: 10, step: 1, desc: 'Max buildable tech tier.' },
        { key: 'ShortGame', label: 'Short Game', type: 'bool_yn', desc: 'Defeat player when all buildings are destroyed.' },
        { key: 'SuperWeapons', label: 'Superweapons', type: 'bool_yn', desc: 'Enable superweapons in skirmish.' },
        { key: 'Bases', label: 'MCV / Bases', type: 'bool_yn', desc: 'Start with a Construction Yard / MCV.' },
        { key: 'Crates', label: 'Crates', type: 'bool_yn', desc: 'Spawn random map crates.' },
        ...(isTs
          ? [{ key: 'Tiberium', label: 'Tiberium Regrows', type: 'bool_yn', desc: 'Allow Tiberium fields to regrow.' }]
          : [
              { key: 'BridgeDestroy', label: 'Destroyable Bridges', type: 'bool_yn', desc: 'Allow bridges to be blown up.' },
              { key: 'MultiEngineer', label: 'Multi-Engineer Capture', type: 'bool_yn', desc: 'Require weakening structures before Engineer capture.' },
            ]),
      ],
    },
  ];
}

function buildTsRa2Template(isTs) {
  return [
    '[Intro]',
    'Play=no',
    '',
    '[Video]',
    'ScreenWidth=1920',
    'ScreenHeight=1080',
    'AllowHiResModes=yes',
    'Windowed=no',
    'NoWindowFrame=no',
    'VideoBackBuffer=no',
    ...(isTs ? ['ScreenBits=16'] : ['AllowVRAMSidebar=no']),
    'StretchMovies=no',
    '',
    '[Options]',
    'GameSpeed=1',
    'ScrollRate=2',
    'ScrollMethod=0',
    'AutoScroll=yes',
    'DetailLevel=2',
    'Difficulty=1',
    'ToolTips=yes',
    'UnitActionLines=yes',
    'ShowHidden=yes',
    'SidebarSide=1',
    '',
    '[Audio]',
    'SoundVolume=0.75',
    'VoiceVolume=0.80',
    'ScoreVolume=0.65',
    'InGameMusic=yes',
    'IsScoreRepeat=no',
    'IsScoreShuffle=yes',
    '',
    '[MultiPlayer]',
    'Handle=Commander',
    'Credits=10000',
    'UnitCount=5',
    'TechLevel=10',
    'ShortGame=yes',
    'SuperWeapons=yes',
    'Bases=yes',
    'Crates=yes',
    '',
  ].join('\r\n');
}

const SAGE_OPTIONS_GROUPS = [
  {
    id: 'display',
    title: 'Display, Resolution & Windowed Mode',
    section: '',
    fields: [
      { key: 'Resolution', label: 'Resolution (W H)', type: 'resolution_space', desc: 'Screen width and height separated by a space (e.g. "1920 1080").' },
      { key: 'Windowed', label: 'Windowed Mode', type: 'bool_yn', desc: 'Run in a window (also add -win to Steam Launch Options for guaranteed windowed mode).' },
      { key: 'Gamma', label: 'Gamma Brightness (0–100)', type: 'number', min: 0, max: 100, step: 5, desc: 'Display gamma brightness (50 = default).' },
    ],
  },
  {
    id: 'graphics',
    title: 'Graphics Detail & Effects',
    section: '',
    fields: [
      { key: 'IdealStaticGameLOD', label: 'Ideal Static LOD', type: 'select', options: ['High', 'Medium', 'Low', 'Custom'], desc: 'Target graphics preset.' },
      { key: 'StaticGameLOD', label: 'Active Static LOD', type: 'select', options: ['Custom', 'High', 'Medium', 'Low'], desc: 'Set to "Custom" so individual graphics toggles below are respected.' },
      { key: 'TextureReduction', label: 'Texture Reduction (0=Highest, 2=Low)', type: 'select', options: ['0', '1', '2'], desc: '0 = full sharpness textures, 1 = half, 2 = quarter.' },
      { key: 'MaxParticleCount', label: 'Max Particle Count', type: 'number', min: 100, max: 20000, step: 500, desc: 'Maximum simultaneous smoke/explosion particles (5000 = High).' },
      { key: 'UseShadowVolumes', label: '3D Shadow Volumes', type: 'bool_yn', desc: 'Enable full 3D dynamic shadows.' },
      { key: 'UseShadowDecals', label: 'Shadow Decals', type: 'bool_yn', desc: 'Enable soft ground shadows under units.' },
      { key: 'UseLightMap', label: 'Light Maps', type: 'bool_yn', desc: 'Enable dynamic terrain lighting.' },
      { key: 'UseCloudMap', label: 'Cloud Shadows', type: 'bool_yn', desc: 'Moving cloud shadows across the battlefield.' },
      { key: 'ExtraAnimations', label: 'Extra Animations', type: 'bool_yn', desc: 'Extra vehicle/infantry idle and ambient animations.' },
      { key: 'HeatEffects', label: 'Heat Haze Effects', type: 'bool_yn', desc: 'Thermal shimmer over jet exhausts and fires.' },
      { key: 'DynamicLOD', label: 'Dynamic LOD', type: 'bool_yn', desc: 'Lower detail automatically during heavy lag.' },
      { key: 'BuildingOcclusion', label: 'Building Occlusion', type: 'bool_yn', desc: 'Draw silhouette outlines for units behind buildings.' },
      { key: 'ShowSoftWaterEdge', label: 'Soft Water Edges', type: 'bool_yn', desc: 'Smooth shoreline water blending.' },
      { key: 'ShowTrees', label: 'Show Trees', type: 'bool_yn', desc: 'Render map trees and foliage.' },
    ],
  },
  {
    id: 'audio',
    title: 'Audio & Mixing',
    section: '',
    fields: [
      { key: 'SFXVolume', label: 'SFX Volume (0–100)', type: 'number', min: 0, max: 100, step: 5, desc: '2D sound effects volume.' },
      { key: 'SFX3DVolume', label: '3D SFX Volume (0–100)', type: 'number', min: 0, max: 100, step: 5, desc: 'Battlefield positional effects volume.' },
      { key: 'VoiceVolume', label: 'Voice Volume (0–100)', type: 'number', min: 0, max: 100, step: 5, desc: 'Unit speech and announcer volume.' },
      { key: 'MusicVolume', label: 'Music Volume (0–100)', type: 'number', min: 0, max: 100, step: 5, desc: 'Soundtrack volume.' },
      { key: 'AudioLOD', label: 'Audio Quality', type: 'select', options: ['High', 'Low'], desc: 'Audio channel quality.' },
      { key: 'NumSounds', label: 'Max Simultaneous Sounds', type: 'number', min: 8, max: 64, step: 2, desc: 'Number of concurrent audio channels (default 16).' },
      { key: 'UseEAX3', label: 'EAX 3 Reverb', type: 'bool_yn', desc: 'Legacy Creative EAX hardware reverb (keep "no" on modern PCs).' },
    ],
  },
  {
    id: 'controls',
    title: 'Controls, Camera & Gameplay',
    section: '',
    fields: [
      { key: 'ScrollFactor', label: 'Camera Scroll Speed (0–100)', type: 'number', min: 10, max: 100, step: 5, desc: 'Map scrolling speed (50 = default).' },
      { key: 'AlternateMouseSetup', label: 'Modern Right-Click Controls', type: 'bool_yn', desc: 'Use right-click to move/attack instead of classic left-click.' },
      { key: 'UseDoubleClickAttackMove', label: 'Double-Click Attack Move', type: 'bool_yn', desc: 'Double-clicking ground issues an attack-move order.' },
      { key: 'Retaliation', label: 'Auto-Retaliation', type: 'bool_yn', desc: 'Idle units automatically return fire.' },
      { key: 'SendDelay', label: 'Multiplayer Send Delay', type: 'bool_yn', desc: 'Add network send buffer (keep "no" for snappy LAN/online).' },
      { key: 'DrawScrollAnchor', label: 'Draw Scroll Anchor', type: 'bool_yn', desc: 'Show right-drag scroll reticle icon.' },
      { key: 'MoveScrollAnchor', label: 'Move Scroll Anchor', type: 'bool_yn', desc: 'Allow scroll anchor to follow cursor.' },
    ],
  },
];

const SAGE_OPTIONS_TEMPLATE = [
  'AlternateMouseSetup = no',
  'AmbientVolume = 50',
  'AudioLOD = High',
  'Brightness = 50',
  'BuildingOcclusion = yes',
  'DrawScrollAnchor = yes',
  'DynamicLOD = no',
  'ExtraAnimations = yes',
  'Gamma = 50',
  'HeatEffects = yes',
  'IdealStaticGameLOD = High',
  'MaxParticleCount = 5000',
  'MoveScrollAnchor = yes',
  'MusicVolume = 55',
  'NumSounds = 16',
  'Resolution = 1920 1080',
  'Retaliation = yes',
  'SFX3DVolume = 79',
  'SFXVolume = 71',
  'ScrollFactor = 50',
  'SendDelay = no',
  'ShowSoftWaterEdge = yes',
  'ShowTrees = yes',
  'StaticGameLOD = Custom',
  'TextureReduction = 0',
  'UseAlternateMouse = no',
  'UseCloudMap = yes',
  'UseDoubleClickAttackMove = yes',
  'UseEAX3 = no',
  'UseLightMap = yes',
  'UseShadowDecals = yes',
  'UseShadowVolumes = yes',
  'VoiceVolume = 70',
  'Windowed = no',
  '',
].join('\r\n');

export const GAME_CONFIG_DEFS = {
  ra1: [
    {
      id: 'redalert',
      file: 'REDALERT.INI',
      label: 'REDALERT.INI',
      subtitle: 'Red Alert 1 display, game speed, audio, intro & skirmish defaults',
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'Video', widthKey: 'Width', heightKey: 'Height', windowedKey: 'Windowed' },
      groups: RA1_CONFIG_GROUPS,
      template: RA1_TEMPLATE,
      tips: [
        'Classic RA95 defaults to 640×400; for crisp widescreen, windowed, or borderless fullscreen on Windows 10/11 & Linux Proton, configure ddraw.ini (cnc-ddraw) right beside REDALERT.INI!',
        'Setting PlayIntro=no skips the startup FMV for instant launching.',
      ],
    },
    {
      id: 'ddraw',
      file: 'ddraw.ini',
      label: 'ddraw.ini (cnc-ddraw)',
      subtitle: 'Modern resolution, windowed/borderless fullscreen, aspect ratio, VSync & OpenGL/D3D9 wrapper',
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'ddraw', widthKey: 'width', heightKey: 'height', windowedKey: 'windowed', fullscreenKey: 'fullscreen', borderKey: 'border' },
      groups: DDRAW_GROUPS,
      template: DDRAW_TEMPLATE,
      tips: [
        'For Borderless Fullscreen: set fullscreen=true, windowed=true, border=false, and width=0 / height=0 (uses native desktop resolution).',
        'Enable singlecpu=true and noactivateapp=true to prevent Alt-Tab freezes on multi-core CPUs.',
      ],
    },
  ],
  ra1r: [
    {
      id: 'redalert',
      file: 'REDALERT.INI',
      label: 'REDALERT.INI',
      subtitle: 'Classic Red Alert engine options inside Red Alert Remastered',
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'Video', widthKey: 'Width', heightKey: 'Height', windowedKey: 'Windowed' },
      groups: RA1_CONFIG_GROUPS,
      template: RA1_TEMPLATE,
      tips: [
        'Note: Red Alert Remastered manages 4K resolution, borderless window, and scaling natively inside its modern in-game Options → Graphics menu (and Steam launch flags).',
        'REDALERT.INI still controls classic engine preferences when running standalone or classic data.',
      ],
    },
  ],
  ts: [
    {
      id: 'sun',
      file: 'SUN.INI',
      label: 'SUN.INI',
      subtitle: 'Tiberian Sun & Firestorm resolution, windowed flags, audio, controls & skirmish defaults',
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'Video', widthKey: 'ScreenWidth', heightKey: 'ScreenHeight', windowedKey: 'Windowed', borderlessKey: 'NoWindowFrame' },
      groups: buildTsRa2Groups(true),
      template: buildTsRa2Template(true),
      tips: [
        'Set AllowHiResModes=yes and VideoBackBuffer=no in [Video] to unlock widescreen resolutions and eliminate menu/scrolling lag on Windows 10/11 & Proton.',
        'For rock-solid windowed or borderless fullscreen, pair SUN.INI with ddraw.ini (cnc-ddraw / CnCNet).',
      ],
    },
    {
      id: 'ddraw',
      file: 'ddraw.ini',
      label: 'ddraw.ini (cnc-ddraw)',
      subtitle: 'Modern display wrapper for Tiberian Sun (windowed, borderless, scaling, VSync, renderer)',
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'ddraw', widthKey: 'width', heightKey: 'height', windowedKey: 'windowed', fullscreenKey: 'fullscreen', borderKey: 'border' },
      groups: DDRAW_GROUPS,
      template: DDRAW_TEMPLATE,
      tips: [
        'For sharp 1080p/1440p/4K scaling without stretched UI, enable maintas=true and renderer=opengl.',
      ],
    },
  ],
  ra2: [
    {
      id: 'ra2',
      file: 'RA2.INI',
      label: 'RA2.INI',
      subtitle: 'Red Alert 2 resolution, HiRes modes, VideoBackBuffer, audio, controls & skirmish defaults',
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'Video', widthKey: 'ScreenWidth', heightKey: 'ScreenHeight', windowedKey: 'Windowed', borderlessKey: 'NoWindowFrame' },
      groups: buildTsRa2Groups(false),
      template: buildTsRa2Template(false),
      tips: [
        'Classic RA2 requires AllowHiResModes=yes in [Video] to show resolutions above 1024×768 in-game, and VideoBackBuffer=no + AllowVRAMSidebar=no to fix modern GPU black screens!',
        'To force windowed mode on stock RA2.exe, pass -win in Steam Launch Options (or use ddraw.ini with cnc-ddraw).',
      ],
    },
    {
      id: 'ddraw',
      file: 'ddraw.ini',
      label: 'ddraw.ini (cnc-ddraw)',
      subtitle: 'Modern display wrapper for Red Alert 2 (windowed, borderless fullscreen, VSync & OpenGL)',
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'ddraw', widthKey: 'width', heightKey: 'height', windowedKey: 'windowed', fullscreenKey: 'fullscreen', borderKey: 'border' },
      groups: DDRAW_GROUPS,
      template: DDRAW_TEMPLATE,
      tips: [
        'cnc-ddraw fixes Alt-Tab crashes, black menu screens, and lets you run RA2 cleanly in Borderless Fullscreen or a resizable window.',
      ],
    },
  ],
  yr: [
    {
      id: 'ra2md',
      file: 'RA2MD.INI',
      label: 'RA2MD.INI',
      subtitle: "Yuri's Revenge resolution, HiRes modes, VideoBackBuffer, audio, controls & skirmish defaults",
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'Video', widthKey: 'ScreenWidth', heightKey: 'ScreenHeight', windowedKey: 'Windowed', borderlessKey: 'NoWindowFrame' },
      groups: buildTsRa2Groups(false),
      template: buildTsRa2Template(false),
      tips: [
        "Yuri's Revenge reads RA2MD.INI (separate from RA2.INI!). Set AllowHiResModes=yes, VideoBackBuffer=no, and AllowVRAMSidebar=no for crisp modern widescreen play.",
        'Add -win to Steam Launch Options for windowed mode, or configure ddraw.ini for Borderless Fullscreen.',
      ],
    },
    {
      id: 'ddraw',
      file: 'ddraw.ini',
      label: 'ddraw.ini (cnc-ddraw)',
      subtitle: "Modern display wrapper for Yuri's Revenge (windowed, borderless fullscreen, VSync & OpenGL)",
      format: 'ini',
      locationKind: 'gameDir',
      resolutionKeys: { section: 'ddraw', widthKey: 'width', heightKey: 'height', windowedKey: 'windowed', fullscreenKey: 'fullscreen', borderKey: 'border' },
      groups: DDRAW_GROUPS,
      template: DDRAW_TEMPLATE,
      tips: [
        'For Borderless Fullscreen: fullscreen=true, windowed=true, border=false. For a standard movable window: fullscreen=false, windowed=true, border=true.',
      ],
    },
  ],
  generals: [
    {
      id: 'options',
      file: 'Options.ini',
      label: 'Options.ini',
      subtitle: 'C&C: Generals resolution, windowed mode, 3D graphics detail, audio & right-click mouse settings',
      format: 'flat',
      locationKind: 'documentsGenerals',
      resolutionKeys: { spaceKey: 'Resolution', windowedKey: 'Windowed' },
      groups: SAGE_OPTIONS_GROUPS,
      template: SAGE_OPTIONS_TEMPLATE,
      tips: [
        'Generals stores Options.ini in "Documents/Command and Conquer Generals Data/Options.ini" (or inside Steam Proton compatdata/2229870 on Linux).',
        'For guaranteed windowed mode on Steam/EA App, add -win to Launch Options (and install GenTool for borderless widescreen + camera FOV fixes).',
        'Tip: Setting StaticGameLOD = Custom ensures your individual shadow, particle, and texture settings stay locked!',
      ],
    },
  ],
  zh: [
    {
      id: 'options',
      file: 'Options.ini',
      label: 'Options.ini',
      subtitle: 'Generals: Zero Hour resolution, windowed mode, 3D graphics detail, audio & right-click mouse settings',
      format: 'flat',
      locationKind: 'documentsZH',
      resolutionKeys: { spaceKey: 'Resolution', windowedKey: 'Windowed' },
      groups: SAGE_OPTIONS_GROUPS,
      template: SAGE_OPTIONS_TEMPLATE,
      tips: [
        'Zero Hour stores Options.ini in "Documents/Command and Conquer Generals Zero Hour Data/Options.ini" (or inside Steam Proton compatdata/2732960 on Linux).',
        'For guaranteed windowed mode, add -win to Steam Launch Options (or install GenTool for automatic borderless windowed + widescreen camera support).',
      ],
    },
  ],
};

/**
 * Lossless parser & serializer for flat Key = Value config files (Generals / Zero Hour Options.ini).
 */
export function parseFlatConfig(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const trailingNewline = text.endsWith('\n');
  const lines = text.split(/\r?\n/);
  if (trailingNewline && lines[lines.length - 1] === '') lines.pop();
  const entries = new Map();
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith(';') || trimmed.startsWith('#')) continue;
    const eq = raw.indexOf('=');
    if (eq === -1) continue;
    const key = raw.slice(0, eq).trim();
    const value = raw.slice(eq + 1).trim();
    if (key) entries.set(key.toLowerCase(), { key, value, lineIndex: i });
  }
  return { format: 'flat', eol, trailingNewline, lines, entries };
}

export function getFlatValue(doc, key) {
  return doc?.entries?.get(String(key).toLowerCase())?.value;
}

export function setFlatValue(doc, key, value) {
  const kLower = String(key).toLowerCase();
  const strVal = String(value);
  const existing = doc.entries.get(kLower);
  if (existing) {
    doc.lines[existing.lineIndex] = `${existing.key} = ${strVal}`;
    existing.value = strVal;
    return;
  }
  const lineIndex = doc.lines.length;
  doc.lines.push(`${key} = ${strVal}`);
  doc.entries.set(kLower, { key, value: strVal, lineIndex });
}

export function serializeFlatConfig(doc) {
  let out = doc.lines.join(doc.eol);
  if (doc.trailingNewline) out += doc.eol;
  return out;
}
