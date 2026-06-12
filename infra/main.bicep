// EGNW-Grove infrastructure
// Deploy: az deployment group create -g rg-egnw-grove-prod -f infra/main.bicep \
//           -p administratorLoginPassword=<pg-password>
//
// v1 keeps the app reachable over the public internet but locked behind
// Entra ID sign-in. Phase 4 (lockdown) adds a Private Endpoint + disables
// public network access — see docs/PROJECT-PLAN.md §4.

@description('Base name used for all resources')
param baseName string = 'egnw-grove'

param location string = resourceGroup().location

@secure()
@description('PostgreSQL admin password')
param administratorLoginPassword string

@description('PostgreSQL admin username')
param administratorLogin string = 'groveadmin'

var planName = 'asp-${baseName}'
var webAppName = 'app-${baseName}'
var pgServerName = 'psql-${baseName}'
var storageName = replace('st${baseName}', '-', '')

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: planName
  location: location
  sku: {
    name: 'P0v3' // Premium v3 needed later for Private Endpoint support
    tier: 'PremiumV3'
  }
  kind: 'linux'
  properties: {
    reserved: true
  }
}

resource webApp 'Microsoft.Web/sites@2023-12-01' = {
  name: webAppName
  location: location
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'NODE|22-lts'
      alwaysOn: true
      appCommandLine: 'npx prisma migrate deploy && node server.js'
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      appSettings: [
        { name: 'WEBSITE_RUN_FROM_PACKAGE', value: '0' }
        { name: 'AUTH_TRUST_HOST', value: 'true' }
        { name: 'ALLOWED_EMAIL_DOMAIN', value: 'evergreengoodwill.org' }
        // Set via portal/CLI after deploy (or wire to Key Vault references):
        // DATABASE_URL, AUTH_SECRET, AUTH_URL,
        // AUTH_MICROSOFT_ENTRA_ID_ID / _SECRET / _TENANT_ID, ADMIN_EMAILS
      ]
    }
  }
}

resource pgServer 'Microsoft.DBforPostgreSQL/flexibleServers@2023-12-01-preview' = {
  name: pgServerName
  location: location
  sku: {
    name: 'Standard_B2s'
    tier: 'Burstable'
  }
  properties: {
    version: '16'
    administratorLogin: administratorLogin
    administratorLoginPassword: administratorLoginPassword
    storage: {
      storageSizeGB: 32
    }
    backup: {
      backupRetentionDays: 14
      geoRedundantBackup: 'Disabled'
    }
  }
}

resource pgDatabase 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2023-12-01-preview' = {
  parent: pgServer
  name: 'grove'
}

// v1 convenience: allow Azure services (the web app) through the PG firewall.
// Replaced by VNet integration + private access in Phase 4.
resource pgFirewallAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2023-12-01-preview' = {
  parent: pgServer
  name: 'AllowAzureServices'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

// Blob storage for Phase 2 (cached Notion images). Private access only.
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
  }
}

output webAppName string = webApp.name
output webAppHostname string = webApp.properties.defaultHostName
output postgresHost string = pgServer.properties.fullyQualifiedDomainName
output storageAccountName string = storage.name
