import { Knex } from 'knex';

export async function seed(knex: Knex): Promise<void> {
  await knex('european_countries').del();

  await knex('european_countries').insert([
    // Western Europe
    { code: 'DE', name: 'Germany', native_name: 'Deutschland', currency: 'EUR', language: 'de', vat_rate: 19.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['AT', 'BE', 'CH', 'CZ', 'DK', 'FR', 'LU', 'NL', 'PL']), timezone: 'Europe/Berlin' },
    { code: 'FR', name: 'France', native_name: 'France', currency: 'EUR', language: 'fr', vat_rate: 20.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['AD', 'BE', 'DE', 'IT', 'LU', 'MC', 'ES', 'CH']), timezone: 'Europe/Paris' },
    { code: 'AT', name: 'Austria', native_name: 'Österreich', currency: 'EUR', language: 'de', vat_rate: 20.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['CH', 'CZ', 'DE', 'HU', 'IT', 'LI', 'SK', 'SI']), timezone: 'Europe/Vienna' },
    { code: 'CH', name: 'Switzerland', native_name: 'Schweiz', currency: 'CHF', language: 'de', vat_rate: 7.7, eu_member: false, eurozone: false, neighboring_countries: JSON.stringify(['AT', 'FR', 'DE', 'IT', 'LI']), timezone: 'Europe/Zurich' },
    { code: 'NL', name: 'Netherlands', native_name: 'Nederland', currency: 'EUR', language: 'nl', vat_rate: 21.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['BE', 'DE']), timezone: 'Europe/Amsterdam' },
    { code: 'BE', name: 'Belgium', native_name: 'België', currency: 'EUR', language: 'nl', vat_rate: 21.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['FR', 'DE', 'LU', 'NL']), timezone: 'Europe/Brussels' },
    { code: 'LU', name: 'Luxembourg', native_name: 'Luxembourg', currency: 'EUR', language: 'fr', vat_rate: 17.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['BE', 'FR', 'DE']), timezone: 'Europe/Luxembourg' },

    // Southern Europe  
    { code: 'IT', name: 'Italy', native_name: 'Italia', currency: 'EUR', language: 'it', vat_rate: 22.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['AT', 'CH', 'FR', 'SI', 'SM', 'VA']), timezone: 'Europe/Rome' },
    { code: 'ES', name: 'Spain', native_name: 'España', currency: 'EUR', language: 'es', vat_rate: 21.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['AD', 'FR', 'GI', 'PT']), timezone: 'Europe/Madrid' },
    { code: 'PT', name: 'Portugal', native_name: 'Portugal', currency: 'EUR', language: 'pt', vat_rate: 23.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['ES']), timezone: 'Europe/Lisbon' },
    { code: 'GR', name: 'Greece', native_name: 'Ελλάδα', currency: 'EUR', language: 'el', vat_rate: 24.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['AL', 'BG', 'MK', 'TR']), timezone: 'Europe/Athens' },

    // Central Europe
    { code: 'PL', name: 'Poland', native_name: 'Polska', currency: 'PLN', language: 'pl', vat_rate: 23.0, eu_member: true, eurozone: false, neighboring_countries: JSON.stringify(['BY', 'CZ', 'DE', 'LT', 'RU', 'SK', 'UA']), timezone: 'Europe/Warsaw' },
    { code: 'CZ', name: 'Czech Republic', native_name: 'Česká republika', currency: 'CZK', language: 'cs', vat_rate: 21.0, eu_member: true, eurozone: false, neighboring_countries: JSON.stringify(['AT', 'DE', 'PL', 'SK']), timezone: 'Europe/Prague' },
    { code: 'SK', name: 'Slovakia', native_name: 'Slovensko', currency: 'EUR', language: 'sk', vat_rate: 20.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['AT', 'CZ', 'HU', 'PL', 'UA']), timezone: 'Europe/Bratislava' },
    { code: 'HU', name: 'Hungary', native_name: 'Magyarország', currency: 'HUF', language: 'hu', vat_rate: 27.0, eu_member: true, eurozone: false, neighboring_countries: JSON.stringify(['AT', 'HR', 'RO', 'RS', 'SI', 'SK', 'UA']), timezone: 'Europe/Budapest' },
    { code: 'SI', name: 'Slovenia', native_name: 'Slovenija', currency: 'EUR', language: 'sl', vat_rate: 22.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['AT', 'HR', 'HU', 'IT']), timezone: 'Europe/Ljubljana' },

    // Eastern Europe
    { code: 'RO', name: 'Romania', native_name: 'România', currency: 'RON', language: 'ro', vat_rate: 19.0, eu_member: true, eurozone: false, neighboring_countries: JSON.stringify(['BG', 'HU', 'MD', 'RS', 'UA']), timezone: 'Europe/Bucharest' },
    { code: 'BG', name: 'Bulgaria', native_name: 'България', currency: 'BGN', language: 'bg', vat_rate: 20.0, eu_member: true, eurozone: false, neighboring_countries: JSON.stringify(['GR', 'MK', 'RO', 'RS', 'TR']), timezone: 'Europe/Sofia' },
    { code: 'HR', name: 'Croatia', native_name: 'Hrvatska', currency: 'EUR', language: 'hr', vat_rate: 25.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['BA', 'HU', 'ME', 'RS', 'SI']), timezone: 'Europe/Zagreb' },

    // Baltic States
    { code: 'EE', name: 'Estonia', native_name: 'Eesti', currency: 'EUR', language: 'et', vat_rate: 20.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['LV', 'RU']), timezone: 'Europe/Tallinn' },
    { code: 'LV', name: 'Latvia', native_name: 'Latvija', currency: 'EUR', language: 'lv', vat_rate: 21.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['BY', 'EE', 'LT', 'RU']), timezone: 'Europe/Riga' },
    { code: 'LT', name: 'Lithuania', native_name: 'Lietuva', currency: 'EUR', language: 'lt', vat_rate: 21.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['BY', 'LV', 'PL', 'RU']), timezone: 'Europe/Vilnius' },

    // Nordic Countries
    { code: 'SE', name: 'Sweden', native_name: 'Sverige', currency: 'SEK', language: 'sv', vat_rate: 25.0, eu_member: true, eurozone: false, neighboring_countries: JSON.stringify(['DK', 'FI', 'NO']), timezone: 'Europe/Stockholm' },
    { code: 'DK', name: 'Denmark', native_name: 'Danmark', currency: 'DKK', language: 'da', vat_rate: 25.0, eu_member: true, eurozone: false, neighboring_countries: JSON.stringify(['DE', 'SE']), timezone: 'Europe/Copenhagen' },
    { code: 'FI', name: 'Finland', native_name: 'Suomi', currency: 'EUR', language: 'fi', vat_rate: 24.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['NO', 'RU', 'SE']), timezone: 'Europe/Helsinki' },
    { code: 'NO', name: 'Norway', native_name: 'Norge', currency: 'NOK', language: 'no', vat_rate: 25.0, eu_member: false, eurozone: false, neighboring_countries: JSON.stringify(['FI', 'RU', 'SE']), timezone: 'Europe/Oslo' },

    // Island Nations
    { code: 'IE', name: 'Ireland', native_name: 'Éire', currency: 'EUR', language: 'en', vat_rate: 23.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify(['GB']), timezone: 'Europe/Dublin' },
    { code: 'IS', name: 'Iceland', native_name: 'Ísland', currency: 'ISK', language: 'is', vat_rate: 24.0, eu_member: false, eurozone: false, neighboring_countries: JSON.stringify([]), timezone: 'Atlantic/Reykjavik' },
    { code: 'MT', name: 'Malta', native_name: 'Malta', currency: 'EUR', language: 'mt', vat_rate: 18.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify([]), timezone: 'Europe/Malta' },
    { code: 'CY', name: 'Cyprus', native_name: 'Κύπρος', currency: 'EUR', language: 'el', vat_rate: 19.0, eu_member: true, eurozone: true, neighboring_countries: JSON.stringify([]), timezone: 'Europe/Nicosia' },

    // Non-EU but relevant
    { code: 'GB', name: 'United Kingdom', native_name: 'United Kingdom', currency: 'GBP', language: 'en', vat_rate: 20.0, eu_member: false, eurozone: false, neighboring_countries: JSON.stringify(['IE']), timezone: 'Europe/London' },
    { code: 'LI', name: 'Liechtenstein', native_name: 'Liechtenstein', currency: 'CHF', language: 'de', vat_rate: 7.7, eu_member: false, eurozone: false, neighboring_countries: JSON.stringify(['AT', 'CH']), timezone: 'Europe/Vaduz' },
  ]);
}