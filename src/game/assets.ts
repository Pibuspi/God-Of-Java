/** URLs do Storage registradas no assets.lock.json; a tela inicial carrega só o menu e a primeira arena. */
// O proxy `/manus-storage` é provisionado em builds/preview publicados, mas o Vite local devolve
// o fallback HTML para esse prefixo. No modo DEV os bytes já restaurados pelo script de assets
// são servidos diretamente pelo Vite; builds de produção continuam usando os paths imutáveis.
const storage = (hash: string, extension: 'png' | 'glb') => `/manus-storage/game/sha256/${hash}.${extension}`
const localModel = (name: string) => `/assets/models/${name}-animated.glb`

export const GAME_ASSETS = {
  menu: import.meta.env.DEV ? '/assets/images/god-of-java-menu.png' : storage('7fd288f89a9bb218aae89ef3d6c2ed838b493c9dfedc3b9b405b63c9412139ca', 'png'),
  models: {
    reaper: import.meta.env.DEV ? localModel('reaper') : storage('3199fe5631cce62c00990a3b15d8e4f9241a822d44f236724936d9b88e60289b', 'glb'),
    vibecoder: import.meta.env.DEV ? localModel('vibecoder') : storage('7e65bf7f05e647647ab3ee1c9b3eaf09c70470177c1ddded721c799396e8fa65', 'glb'),
    dodoi: import.meta.env.DEV ? localModel('dodoi') : storage('fab4f458582e59eeed8c118e86e409f64993f6fb6d0c4dab2439d4cc468c572c', 'glb'),
    silvio: import.meta.env.DEV ? localModel('silvio') : storage('86a969da4f1e89f3d996e90dd93d81712ba8fe4ffe39e99cb04f1629ebd5e8a8', 'glb'),
  },
} as const
