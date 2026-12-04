import defaultCurrencyConfig from '../../../data/currencyConfig.json'
import defaultSiteConfig from '../../../data/siteConfig.json'
import { requireAdminSession } from '../../utils/admin/auth'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import { getAdminStorage } from '../../utils/admin/storage'

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const storage = getAdminStorage(event)
    const [currencyFile, siteFile] = await Promise.all([
      storage.readFile('data/currencyConfig.json'),
      storage.readFile('data/siteConfig.json'),
    ])

    let currencyConfig = defaultCurrencyConfig
    let siteConfig = defaultSiteConfig

    if (currencyFile?.content) {
      currencyConfig = JSON.parse(currencyFile.content)
    }
    if (siteFile?.content) {
      siteConfig = JSON.parse(siteFile.content)
    }

    return {
      success: true,
      data: {
        mode: storage.mode,
        currencyConfig,
        siteConfig,
        shas: {
          currencyConfig: currencyFile?.sha,
          siteConfig: siteFile?.sha,
        },
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'settings.get')
  }
})
