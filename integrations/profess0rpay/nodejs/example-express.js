const express = require('express');
const { Profess0rPayClient } = require('./profess0rpay');

const app = express();
app.use(express.json());

const pp = new Profess0rPayClient('https://pay.yourdomain.com', process.env.PROFESS0RPAY_API_KEY || 'YOUR_API_KEY');

app.post('/checkout', async (req, res) => {
  const result = await pp.createPayment({
    full_name: req.body.name || 'Customer',
    email_address: req.body.email || 'customer@example.com',
    mobile_number: req.body.phone || '01700000000',
    amount: req.body.amount || 100,
    currency: 'BDT',
    return_url: 'https://shop.yourdomain.com/thank-you',
    webhook_url: 'https://shop.yourdomain.com/webhook/profess0rpay',
    metadata: { order_id: req.body.order_id || 1001 },
  });

  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ pp_id: result.pp_id, checkout_url: result.pp_url });
});

app.post('/webhook/profess0rpay', async (req, res) => {
  const result = await pp.verifyWebhook(req.body);
  if (!result.ok) {
    return res.status(400).send(result.error);
  }
  if (result.completed) {
    const tx = result.data;
    console.log('Verified payment:', tx.pp_id, tx.amount, tx.currency, tx.metadata);
    // TODO: Mark your order paid after verifying amount & duplicate status
  }
  return res.status(200).send('OK');
});

app.listen(3000, () => console.log('Listening on http://localhost:3000'));
