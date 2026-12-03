import { unprovenPubkeyBytes } from '../../utils/bitcoin-script';

// k*G for k = 1..15, so every key is a valid secp256k1 point
const KEYS = [
  '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798',
  '02c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5',
  '02f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9',
  '02e493dbf1c10d80f3581e4904930b1404cc6c13900ee0758474fa94abe8c4cd13',
  '022f8bde4d1a07209355b4a7250a5c5128e88b84bddc619ab7cba8d569b240efe4',
  '03fff97bd5755eeea420453a14355235d382f6472f8568a18b2f057a1460297556',
  '025cbdf0646e5db4eaa398f365f2ea7a0e3d419b7e0330e39ce92bddedcac4f9bc',
  '022f01e5e15cca351daff3843fb70f3c2f0a1bdd05e5af888a67784ef3e10a2a01',
  '03acd484e2f0c7f65309ad178a9f559abde09796974c57e714c35f110dfc27ccbe',
  '03a0434d9e47f3c86235477c7b1ae6ae5d3442d49b1943c2b752a68e2a47e247c7',
  '03774ae7f858a9411e5ef4246b70c65aac5649980be5c17891bbec17895da008cb',
  '03d01115d548e7561b15c38f004d734633687cf4419620095bc5b0f47070afe85a',
  '03f28773c2d975288bc7d1d205c3748651b075fbc6610e58cddeeddf8f19405aa8',
  '03499fdf9e895e719cfd64e67f07d38e3226aa7b63678949e6e49b241a60e823e4',
  '02d7924d4f7d43ea965a465ae3095ff41131e5946f3c85f79e44adbcf8e27e080e',
];
const SIG = '3044' + '0220' + '11'.repeat(32) + '0220' + '22'.repeat(32) + '01';

function multisig(m: number, keys: string[]): string {
  return (0x50 + m).toString(16) + keys.map(key => '21' + key).join('') + (0x50 + keys.length).toString(16) + 'ae';
}

describe('unprovenPubkeyBytes', () => {
  test('an ordinary 2-of-3 multisig carries no data', () => {
    const script = multisig(2, KEYS.slice(0, 3));
    expect(unprovenPubkeyBytes(script, ['', SIG, SIG, script])).toBe(0);
  });

  test('a 1-of-15 multisig signed once carries its unproven keys as data', () => {
    const script = multisig(1, KEYS);
    expect(unprovenPubkeyBytes(script, ['', SIG, script])).toBeGreaterThan(0);
  });

  test('a 15-of-15 multisig proves every key', () => {
    const script = multisig(15, KEYS);
    expect(unprovenPubkeyBytes(script, ['', ...Array(15).fill(SIG), script])).toBe(0);
  });
});
