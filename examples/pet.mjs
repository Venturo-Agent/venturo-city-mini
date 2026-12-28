// No key, network call or state. The caller chooses when to install the plugin.
export function installPet(api) {
  return api.register('pet.ask', async ({input}, {signal})=>{
    signal.throwIfAborted()
    const room=api.room().id
    const hint={lodge:'看看窗邊那杯茶。',cafe:'肉桂捲剛出爐！',library:'書桌上的那本書翻開了。'}
    return {text:input.text.includes('你好')?'嗨，我在這裡。':hint[room]}
  })
}
