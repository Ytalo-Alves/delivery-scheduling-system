const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('deliveryDesktop', {
  platform: process.platform,
  apiUrl: process.env.DELIVERY_API_URL || 'http://127.0.0.1:3333'
});
