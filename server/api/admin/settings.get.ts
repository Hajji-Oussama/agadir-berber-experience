import defaultCategoriesConfig from '../../../data/categoriesConfig.json'
import defaultCurrencyConfig from '../../../data/currencyConfig.json'
import defaultSeoConfig from '../../../data/seoConfig.json'
import defaultSiteConfig from '../../../data/siteConfig.json'
import { requireAdminSession } from '../../utils/admin/auth'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import { getAdminStorage } from '../../utils/admin/storage'

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const storage = getAdminStorage(event)
    const [currencyFile, siteFile, categoriesFile, seoFile] = await Promise.all([
      storage.readFile('data/currencyConfig.json'),
      storage.readFile('data/siteConfig.json'),
      storage.readFile('data/categoriesConfig.json'),
      storage.readFile('data/seoConfig.json'),
    ])

    return {
      success: true,
      data: {
        mode: storage.mode,
        currencyConfig: currencyFile?.content
          ? JSON.parse(currencyFile.content)
          : defaultCurrencyConfig,
        siteConfig: siteFile?.content ? JSON.parse(siteFile.content) : defaultSiteConfig,
        categoriesConfig: categoriesFile?.content
          ? JSON.parse(categoriesFile.content)
          : defaultCategoriesConfig,
        seoConfig: seoFile?.content ? JSON.parse(seoFile.content) : defaultSeoConfig,
        shas: {
          currencyConfig: currencyFile?.sha,
          siteConfig: siteFile?.sha,
          categoriesConfig: categoriesFile?.sha,
          seoConfig: seoFile?.sha,
        },
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'settings.get')
  }
})
