App({
  onLaunch() {
    wx.onError((err) => {
      console.error('[GlobalError]', err)
    })

    wx.onUnhandledRejection((res) => {
      console.error('[UnhandledRejection]', res?.reason || res)
    })

    const wrapAsyncApi = (name) => {
      const original = wx[name]
      if (typeof original !== 'function') return

      wx[name] = function (options = {}) {
        try {
          const url = options?.url || options?.header?.Referer || ''
          if (url) console.info(`[NetTrace:${name}]`, url)
        } catch (e) {}

        const onFail = options.fail
        const onComplete = options.complete

        return original.call(wx, {
          ...options,
          fail: (err) => {
            console.error(`[NetTrace:${name}:fail]`, options?.url || '', err)
            if (typeof onFail === 'function') onFail(err)
          },
          complete: (res) => {
            if (res?.errMsg && String(res.errMsg).includes('timeout')) {
              console.error(`[NetTrace:${name}:timeout]`, options?.url || '', res)
            }
            if (typeof onComplete === 'function') onComplete(res)
          }
        })
      }
    }

    ;['request', 'connectSocket', 'uploadFile', 'downloadFile'].forEach(wrapAsyncApi)
  }
})

