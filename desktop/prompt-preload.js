const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("promptApi", { submit: (v) => ipcRenderer.send("prompt:result", v) });
