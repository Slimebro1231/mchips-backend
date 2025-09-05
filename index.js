import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import { createPublicClient, formatUnits, http } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Construct a reliable, absolute path to the artifact file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const artifactPath = path.resolve(__dirname, '../cgate/artifacts/contracts/mchips.sol/mchips.json'); // Corrected path
const contractArtifact = JSON.parse(readFileSync(artifactPath, 'utf-8'));
const contractAbi = contractArtifact.abi;

const app = express();
const port = process.env.PORT || 3000;

// Setup the Viem client to communicate with the Amoy testnet
const client = createPublicClient({
  chain: polygonAmoy,
  transport: http(process.env.AMOY_RPC_URL),
});

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('mchips token gating server is running!');
});

// The main token-gating endpoint
app.get('/check-balance/:address', async (req, res) => {
  const { address } = req.params;
  const contractAddress = process.env.MCHIPS_CONTRACT_ADDRESS;
  const requiredBalance = BigInt(process.env.REQUIRED_BALANCE || 1);

  if (!address || !contractAddress) {
    return res.status(400).json({ error: 'Missing address or contract address configuration.' });
  }

  try {
    const balance = await client.readContract({
      address: `0x${contractAddress.substring(2)}`, // Ensure address is hex prefixed
      abi: contractAbi,
      functionName: 'balanceOf',
      args: [`0x${address.substring(2)}`], // Ensure address is hex prefixed
    });

    // The balance is returned as a BigInt with 18 decimals, so we compare it directly.
    // For logging, we can format it.
    const formattedBalance = formatUnits(balance, 18);
    console.log(`Address: ${address}, Balance: ${formattedBalance} MC`);

    const hasAccess = balance >= requiredBalance * BigInt(10**18); // Compare with decimals

    res.json({ hasAccess });
  } catch (error) {
    console.error('Error checking balance:', error);
    res.status(500).json({ error: 'Failed to check token balance.' });
  }
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
