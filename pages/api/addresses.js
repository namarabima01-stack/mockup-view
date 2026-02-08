import fs from 'fs'
import path from 'path'

const addressesFile = path.join(process.cwd(), 'data', 'addresses.json')

// Ensure data directory exists
if (!fs.existsSync(path.join(process.cwd(), 'data'))) {
  fs.mkdirSync(path.join(process.cwd(), 'data'))
}

// Initialize addresses file if it doesn't exist
if (!fs.existsSync(addressesFile)) {
  fs.writeFileSync(addressesFile, JSON.stringify([], null, 2))
}

function readAddresses() {
  try {
    const data = fs.readFileSync(addressesFile, 'utf8')
    return JSON.parse(data)
  } catch (error) {
    console.error('Error reading addresses:', error)
    return []
  }
}

function writeAddresses(addresses) {
  try {
    fs.writeFileSync(addressesFile, JSON.stringify(addresses, null, 2))
  } catch (error) {
    console.error('Error writing addresses:', error)
    throw error
  }
}

export default function handler(req, res) {
  const { method } = req

  switch (method) {
    case 'GET':
      try {
        const addresses = readAddresses()
        res.status(200).json(addresses)
      } catch (error) {
        res.status(500).json({ error: 'Failed to read addresses' })
      }
      break

    case 'POST':
      try {
        const addresses = readAddresses()
        const newAddress = {
          id: Date.now().toString(),
          ...req.body,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
        addresses.push(newAddress)
        writeAddresses(addresses)
        res.status(201).json(newAddress)
      } catch (error) {
        res.status(500).json({ error: 'Failed to create address' })
      }
      break

    case 'PUT':
      try {
        const { id } = req.query
        const addresses = readAddresses()
        const index = addresses.findIndex(addr => addr.id === id)
        
        if (index === -1) {
          return res.status(404).json({ error: 'Address not found' })
        }

        const updatedAddress = {
          ...addresses[index],
          ...req.body,
          updatedAt: new Date().toISOString()
        }
        
        addresses[index] = updatedAddress
        writeAddresses(addresses)
        res.status(200).json(updatedAddress)
      } catch (error) {
        res.status(500).json({ error: 'Failed to update address' })
      }
      break

    case 'DELETE':
      try {
        const { id } = req.query
        const addresses = readAddresses()
        const filteredAddresses = addresses.filter(addr => addr.id !== id)
        
        if (filteredAddresses.length === addresses.length) {
          return res.status(404).json({ error: 'Address not found' })
        }

        writeAddresses(filteredAddresses)
        res.status(200).json({ message: 'Address deleted successfully' })
      } catch (error) {
        res.status(500).json({ error: 'Failed to delete address' })
      }
      break

    default:
      res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE'])
      res.status(405).end(`Method ${method} Not Allowed`)
  }
}