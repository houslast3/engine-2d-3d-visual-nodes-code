// Jogo exportado pela LLF Game Engine v2.0 — abra index.html para jogar!
window.LLF_GAME_DATA = {
  "engine": "LLF Game Engine v2.0",
  "title": "LLF Arena FPS (3D+2D)",
  "mode": "3d",
  "exportedAt": "2026-12-22T18:01:53.648Z",
  "customSounds": {},
  "layers": [
    {
      "id": 0,
      "name": "Background",
      "color": "#64748b",
      "visible": true,
      "locked": false,
      "opacity": 1
    },
    {
      "id": 1,
      "name": "Plataformas / Cenário",
      "color": "#22c55e",
      "visible": true,
      "locked": false,
      "opacity": 1
    },
    {
      "id": 2,
      "name": "Gameplay (Player/Inim.)",
      "color": "#4f8cff",
      "visible": true,
      "locked": false,
      "opacity": 1
    },
    {
      "id": 3,
      "name": "Coletáveis / FX",
      "color": "#facc15",
      "visible": true,
      "locked": false,
      "opacity": 1
    },
    {
      "id": 4,
      "name": "UI / Overlay",
      "color": "#a855f7",
      "visible": true,
      "locked": false,
      "opacity": 1
    }
  ],
  "uiHTML": "<div class=\"uib-item\" data-size=\"210×24px • 105°\" style=\"position: absolute; left: 20px; top: 18px; width: 210px; min-height: 24px; transform: rotate(105deg); transform-origin: center center; cursor: default; pointer-events: auto; box-sizing: border-box;\"><div style=\"width: 100%; height: 24px; background: rgb(15, 23, 42); border: 1px solid rgb(51, 65, 85); border-radius: 8px; overflow: hidden; position: relative;\"><div style=\"width: 100%; height: 100%; background: rgb(34, 197, 94);\"></div><span style=\"position: absolute; inset: 0px; display: flex; align-items: center; justify-content: center; font-size: 10.5px; font-weight: 700; color: rgb(255, 255, 255);\">VIDA 100%</span></div></div><div class=\"uib-item\" data-size=\"175×30px • 0°\" style=\"position: absolute; left: 20px; top: 50px; width: 175px; min-height: 30px; transform: rotate(0deg); transform-origin: center center; cursor: default; pointer-events: auto; box-sizing: border-box;\"><div style=\"padding: 6px 12px; background: rgb(15, 23, 42); color: rgb(56, 189, 248); border-radius: 12px; font-weight: 700; font-size: 12px; text-align: center; border: 1px solid rgba(255, 255, 255, 0.12);\">MUNIÇÃO: 12 / 12</div></div><div class=\"uib-item\" data-size=\"195×30px • 0°\" style=\"position: absolute; left: 20px; top: 88px; width: 195px; min-height: 30px; transform: rotate(0deg); transform-origin: center center; cursor: default; pointer-events: auto; box-sizing: border-box;\"><div style=\"padding: 6px 12px; background: rgb(15, 23, 42); color: rgb(250, 204, 21); border-radius: 12px; font-weight: 700; font-size: 12px; text-align: center; border: 1px solid rgba(255, 255, 255, 0.12);\">ABATES: 0 • PTS: 0</div></div><div class=\"uib-item\" data-size=\"110×28px • 0°\" style=\"position: absolute; left: 20px; top: 126px; width: 110px; min-height: 28px; transform: rotate(0deg); transform-origin: center center; cursor: default; pointer-events: auto; box-sizing: border-box;\"><div style=\"padding: 6px 12px; background: rgb(30, 27, 75); color: rgb(196, 181, 253); border-radius: 12px; font-weight: 700; font-size: 12px; text-align: center; border: 1px solid rgba(255, 255, 255, 0.12);\">ONDA 1</div></div><div class=\"uib-item\" data-size=\"155×36px • 0°\" style=\"position: absolute; left: 20px; top: 416px; width: 155px; min-height: 36px; transform: rotate(0deg); transform-origin: center center; cursor: default; pointer-events: auto; box-sizing: border-box;\"><button style=\"width: 100%; height: 36px; background: rgb(2, 132, 199); color: rgb(255, 255, 255); border-width: medium; border-style: none; border-color: currentcolor; border-image: none; border-radius: 8px; font-weight: 700; font-size: 13px; cursor: pointer; box-shadow: rgba(0, 0, 0, 0.35) 0px 4px 12px;\">RECARREGAR (R)</button></div><div class=\"uib-item\" data-size=\"120×36px • 0°\" style=\"position: absolute; left: 186px; top: 416px; width: 120px; min-height: 36px; transform: rotate(0deg); transform-origin: center center; cursor: default; pointer-events: auto; box-sizing: border-box;\"><button style=\"width: 100%; height: 36px; background: rgb(71, 85, 105); color: rgb(255, 255, 255); border-width: medium; border-style: none; border-color: currentcolor; border-image: none; border-radius: 8px; font-weight: 700; font-size: 13px; cursor: pointer; box-shadow: rgba(0, 0, 0, 0.35) 0px 4px 12px;\">REINICIAR</button></div>",
  "visualGraph": {
    "variables": {
      "vida": 0,
      "municao": 12,
      "municaoMax": 12,
      "abates": 0,
      "pontos": 0,
      "onda": 1,
      "estado": "gameover",
      "mensagem": "GAME OVER — Clique em Reiniciar!"
    },
    "nodes": [
      {
        "id": "vg_23",
        "type": "event.onStart",
        "label": "Ao Iniciar",
        "category": "Event",
        "color": "#ef4444",
        "x": 24,
        "y": 24,
        "inputs": [],
        "outputs": [
          "flow"
        ],
        "params": {},
        "fields": []
      },
      {
        "id": "vg_24",
        "type": "var.set",
        "label": "Definir Variável",
        "category": "Variables",
        "color": "#10b981",
        "x": 304,
        "y": 24,
        "inputs": [
          "flow",
          "value"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "name": "vida",
          "value": "100"
        },
        "fields": [
          {
            "key": "name",
            "label": "Var",
            "kind": "text"
          },
          {
            "key": "value",
            "label": "Valor",
            "kind": "text"
          }
        ]
      },
      {
        "id": "vg_25",
        "type": "var.set",
        "label": "Definir Variável",
        "category": "Variables",
        "color": "#10b981",
        "x": 584,
        "y": 24,
        "inputs": [
          "flow",
          "value"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "name": "municao",
          "value": "12"
        }
      },
      {
        "id": "vg_26",
        "type": "var.set",
        "label": "Definir Variável",
        "category": "Variables",
        "color": "#10b981",
        "x": 864,
        "y": 24,
        "inputs": [
          "flow",
          "value"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "name": "onda",
          "value": "1"
        }
      },
      {
        "id": "vg_27",
        "type": "action.log",
        "label": "Console Log",
        "category": "UI",
        "color": "#22c55e",
        "x": 1144,
        "y": 24,
        "inputs": [
          "flow",
          "message"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "message": "LLF Arena FPS (3D+2D) iniciado!"
        },
        "fields": [
          {
            "key": "message",
            "label": "Msg",
            "kind": "text"
          }
        ]
      },
      {
        "id": "vg_28",
        "type": "event.onUpdate",
        "label": "A Cada Frame",
        "category": "Event",
        "color": "#ef4444",
        "x": 24,
        "y": 210,
        "inputs": [],
        "outputs": [
          "flow",
          "dt"
        ],
        "params": {},
        "fields": []
      },
      {
        "id": "vg_29",
        "type": "fps.moveAndLook",
        "label": "FPS Mover & Olhar (WASD)",
        "category": "Physics",
        "color": "#06b6d4",
        "x": 304,
        "y": 210,
        "inputs": [
          "flow"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "speed": 9.5,
          "turnSpeed": 2.2,
          "arenaLimit": 16.5
        },
        "fields": [
          {
            "key": "speed",
            "label": "Vel.",
            "kind": "number"
          },
          {
            "key": "turnSpeed",
            "label": "Giro",
            "kind": "number"
          },
          {
            "key": "arenaLimit",
            "label": "Limite",
            "kind": "number"
          }
        ]
      },
      {
        "id": "vg_30",
        "type": "fps.enemyAI",
        "label": "FPS IA Inimigos 3D",
        "category": "AI",
        "color": "#8b5cf6",
        "x": 584,
        "y": 210,
        "inputs": [
          "flow"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "tag": "enemy",
          "damage": 12,
          "attackRange": 1.9
        },
        "fields": [
          {
            "key": "tag",
            "label": "Tag",
            "kind": "text"
          },
          {
            "key": "damage",
            "label": "Dano",
            "kind": "number"
          },
          {
            "key": "attackRange",
            "label": "Dist.",
            "kind": "number"
          }
        ]
      },
      {
        "id": "vg_31",
        "type": "fps.collectPickups",
        "label": "FPS Coletar Munição/HP",
        "category": "Game",
        "color": "#4f8cff",
        "x": 864,
        "y": 210,
        "inputs": [
          "flow"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "radius": 2,
          "ammoGain": 8,
          "healGain": 30,
          "sfx": "coin"
        },
        "fields": [
          {
            "key": "radius",
            "label": "Raio",
            "kind": "number"
          },
          {
            "key": "ammoGain",
            "label": "+Munição",
            "kind": "number"
          },
          {
            "key": "healGain",
            "label": "+Vida",
            "kind": "number"
          },
          {
            "key": "sfx",
            "label": "Som",
            "kind": "select",
            "options": [
              "coin",
              "jump",
              "hit",
              "powerup",
              "victory",
              "laser",
              "explosion"
            ]
          }
        ]
      },
      {
        "id": "vg_32",
        "type": "fps.syncHUD",
        "label": "FPS Sincronizar HUD",
        "category": "UI",
        "color": "#22c55e",
        "x": 1144,
        "y": 210,
        "inputs": [
          "flow"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "title": "LLF Arena FPS (3D+2D)"
        },
        "fields": [
          {
            "key": "title",
            "label": "Título",
            "kind": "text"
          }
        ]
      },
      {
        "id": "vg_33",
        "type": "event.onKeyDown",
        "label": "Tecla Pressionada",
        "category": "Event",
        "color": "#ef4444",
        "x": 24,
        "y": 400,
        "inputs": [],
        "outputs": [
          "flow"
        ],
        "params": {
          "key": "Space"
        },
        "fields": [
          {
            "key": "key",
            "label": "Tecla",
            "kind": "select",
            "options": [
              "Space",
              "KeyW",
              "KeyA",
              "KeyS",
              "KeyD",
              "KeyE",
              "KeyQ",
              "KeyR",
              "KeyH",
              "ArrowUp",
              "ArrowDown",
              "ArrowLeft",
              "ArrowRight",
              "ShiftLeft",
              "Enter",
              "KeyF",
              "KeyJ",
              "KeyK"
            ]
          }
        ]
      },
      {
        "id": "vg_34",
        "type": "fps.shoot",
        "label": "FPS Atirar (Raycast 3D)",
        "category": "Game",
        "color": "#4f8cff",
        "x": 304,
        "y": 400,
        "inputs": [
          "flow"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "range": 36,
          "damage": 1,
          "pointsPerKill": 100,
          "sfx": "laser",
          "sfxKill": "explosion"
        },
        "fields": [
          {
            "key": "range",
            "label": "Alcance",
            "kind": "number"
          },
          {
            "key": "damage",
            "label": "Dano",
            "kind": "number"
          },
          {
            "key": "pointsPerKill",
            "label": "Pts Abate",
            "kind": "number"
          },
          {
            "key": "sfx",
            "label": "Som Tiro",
            "kind": "select"
          },
          {
            "key": "sfxKill",
            "label": "Som Abate",
            "kind": "select"
          }
        ]
      },
      {
        "id": "vg_35",
        "type": "event.onKeyDown",
        "label": "Tecla Pressionada",
        "category": "Event",
        "color": "#ef4444",
        "x": 24,
        "y": 570,
        "inputs": [],
        "outputs": [
          "flow"
        ],
        "params": {
          "key": "KeyR"
        }
      },
      {
        "id": "vg_36",
        "type": "fps.reload",
        "label": "FPS Recarregar (R)",
        "category": "Game",
        "color": "#4f8cff",
        "x": 304,
        "y": 570,
        "inputs": [
          "flow"
        ],
        "outputs": [
          "flow"
        ],
        "params": {
          "maxAmmo": 12,
          "sfx": "powerup"
        },
        "fields": [
          {
            "key": "maxAmmo",
            "label": "Munição",
            "kind": "number"
          },
          {
            "key": "sfx",
            "label": "Som",
            "kind": "select"
          }
        ]
      }
    ],
    "edges": [
      {
        "id": "edge_1797962485733_stxe",
        "fromId": "vg_23",
        "fromPort": "flow",
        "toId": "vg_24",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_zzyr",
        "fromId": "vg_24",
        "fromPort": "flow",
        "toId": "vg_25",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_epx1",
        "fromId": "vg_25",
        "fromPort": "flow",
        "toId": "vg_26",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_hrau",
        "fromId": "vg_26",
        "fromPort": "flow",
        "toId": "vg_27",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_3m8w",
        "fromId": "vg_28",
        "fromPort": "flow",
        "toId": "vg_29",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_e3ju",
        "fromId": "vg_29",
        "fromPort": "flow",
        "toId": "vg_30",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_bghe",
        "fromId": "vg_30",
        "fromPort": "flow",
        "toId": "vg_31",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_ljku",
        "fromId": "vg_31",
        "fromPort": "flow",
        "toId": "vg_32",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_i9wb",
        "fromId": "vg_33",
        "fromPort": "flow",
        "toId": "vg_34",
        "toPort": "flow"
      },
      {
        "id": "edge_1797962485733_ubbs",
        "fromId": "vg_35",
        "fromPort": "flow",
        "toId": "vg_36",
        "toPort": "flow"
      }
    ]
  },
  "nodes": [
    {
      "name": "KeyLight",
      "type": "Light",
      "tag": "",
      "color": "#38bdf8",
      "x": 10,
      "y": 18,
      "z": 12,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "JogadorFPS",
      "type": "Node",
      "tag": "player",
      "color": "#38bdf8",
      "x": 0,
      "y": 1.7,
      "z": 10,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": {
        "type": "box",
        "enabled": true,
        "isTrigger": false,
        "offsetX": 0,
        "offsetY": 0,
        "radius": 0.5,
        "w": 1,
        "h": 1
      },
      "spriteDataUrl": null
    },
    {
      "name": "ChaoArena",
      "type": "Mesh",
      "tag": "ground",
      "color": "#38bdf8",
      "x": 0,
      "y": -0.25,
      "z": 0,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "ParedeNorte",
      "type": "Mesh",
      "tag": "wall",
      "color": "#38bdf8",
      "x": 0,
      "y": 2.2,
      "z": -18,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "ParedeNorte_Neon",
      "type": "Mesh",
      "tag": "decor",
      "color": "#38bdf8",
      "x": 0,
      "y": 3.6,
      "z": -17.55,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "ParedeSul",
      "type": "Mesh",
      "tag": "wall",
      "color": "#38bdf8",
      "x": 0,
      "y": 2.2,
      "z": 18,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "ParedeSul_Neon",
      "type": "Mesh",
      "tag": "decor",
      "color": "#38bdf8",
      "x": 0,
      "y": 3.6,
      "z": 17.55,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "ParedeLeste",
      "type": "Mesh",
      "tag": "wall",
      "color": "#38bdf8",
      "x": 18,
      "y": 2.2,
      "z": 0,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "ParedeLeste_Neon",
      "type": "Mesh",
      "tag": "decor",
      "color": "#38bdf8",
      "x": 17.55,
      "y": 3.6,
      "z": 0,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "ParedeOeste",
      "type": "Mesh",
      "tag": "wall",
      "color": "#38bdf8",
      "x": -18,
      "y": 2.2,
      "z": 0,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "ParedeOeste_Neon",
      "type": "Mesh",
      "tag": "decor",
      "color": "#38bdf8",
      "x": -17.55,
      "y": 3.6,
      "z": 0,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "Cobertura_1",
      "type": "Mesh",
      "tag": "wall",
      "color": "#38bdf8",
      "x": -6.5,
      "y": 1.2,
      "z": -3,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "Cobertura_2",
      "type": "Mesh",
      "tag": "wall",
      "color": "#38bdf8",
      "x": 6.5,
      "y": 1.2,
      "z": -3,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "Cobertura_3",
      "type": "Mesh",
      "tag": "wall",
      "color": "#38bdf8",
      "x": -6.5,
      "y": 1.2,
      "z": 5,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "Cobertura_4",
      "type": "Mesh",
      "tag": "wall",
      "color": "#38bdf8",
      "x": 6.5,
      "y": 1.2,
      "z": 5,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "AlvoRobo_1",
      "type": "Mesh",
      "tag": "enemy",
      "color": "#38bdf8",
      "x": -4.091381766813255,
      "y": 1.5,
      "z": 1.8172364663734584,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": {
        "type": "box",
        "enabled": true,
        "isTrigger": false,
        "offsetX": 0,
        "offsetY": 0,
        "radius": 0.5,
        "w": 1,
        "h": 1
      },
      "spriteDataUrl": null
    },
    {
      "name": "AlvoRobo_2",
      "type": "Mesh",
      "tag": "enemy",
      "color": "#38bdf8",
      "x": 0,
      "y": 1.5,
      "z": 6.310175000000007,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "AlvoRobo_3",
      "type": "Mesh",
      "tag": "enemy",
      "color": "#38bdf8",
      "x": 0.6370726502199203,
      "y": 1.5,
      "z": 8.725854699560168,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "AlvoRobo_4",
      "type": "Mesh",
      "tag": "enemy",
      "color": "#38bdf8",
      "x": -1.0312290189295434,
      "y": 1.5,
      "z": 9.140642484225387,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "AlvoRobo_5",
      "type": "Mesh",
      "tag": "enemy",
      "color": "#38bdf8",
      "x": 1.0257669656315793,
      "y": 1.5,
      "z": 9.145194195307006,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "AlvoRobo_6",
      "type": "Mesh",
      "tag": "enemy",
      "color": "#38bdf8",
      "x": 0,
      "y": 1.5,
      "z": 8.667209999999994,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "CaixaMunicao_1",
      "type": "Mesh",
      "tag": "ammo",
      "color": "#38bdf8",
      "x": -11,
      "y": 0.55,
      "z": 8,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "CaixaMunicao_2",
      "type": "Mesh",
      "tag": "ammo",
      "color": "#38bdf8",
      "x": 11,
      "y": 0.55,
      "z": 8,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "CaixaMunicao_3",
      "type": "Mesh",
      "tag": "ammo",
      "color": "#38bdf8",
      "x": 0,
      "y": 0.55,
      "z": 2,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "KitMedico_1",
      "type": "Mesh",
      "tag": "medkit",
      "color": "#38bdf8",
      "x": -13,
      "y": 0.55,
      "z": -6,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    },
    {
      "name": "KitMedico_2",
      "type": "Mesh",
      "tag": "medkit",
      "color": "#38bdf8",
      "x": 13,
      "y": 0.55,
      "z": -6,
      "sx": 1,
      "sy": 1,
      "sz": 1,
      "w": 32,
      "h": 32,
      "visible": true,
      "collider": null,
      "spriteDataUrl": null
    }
  ],
  "hasCustomHTML": false,
  "hasCustomCode": false
};
