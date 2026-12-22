import { Worker } from '@notionhq/workers'
const worker = new Worker()
export default worker
worker.customBlock('salesDashboard', {
  grants: [{ action: "page.read", resource: ["data_source:opportunities", "data_source:accounts"] }],
  path: './blocks/hello-world', command: 'npx vite build', output: 'dist',
  name: 'Sales executive dashboard', description: 'A live overview of opportunities and account health',
  icon: { type: 'emoji', emoji: '📊' }, slashCommand: 'sales-dashboard', version: 1,
  dataSources: {
    opportunities: { name: 'Salesforce Opportunities', properties: {
      name: {name:'Deal Name',type:'title'}, stage: {name:'Stage',type:'select'},
      forecast: {name:'Forecast Category',type:'select'}, value: {name:'Value',type:'number'},
      currency: {name:'Currency',type:'rich_text'}
    }},
    accounts: { name: 'Salesforce Accounts', properties: {
      name: {name:'Account Name',type:'title'}, health: {name:'Account Health',type:'select'},
      segment: {name:'Segment',type:'select'}, arr: {name:'ARR (USD)',type:'number'}
    }}
  }
})
