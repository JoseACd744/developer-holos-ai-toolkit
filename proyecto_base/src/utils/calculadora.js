function calcularPrecioCasa({
  ingresosMensuales,
  valorEnganche,
  interesEntidadFinanciera = 8.5,
  plazoAnios = 25
}) {
  if (ingresosMensuales <= 0 || valorEnganche < 0) {
    throw new Error("Valores inválidos");
  }

  // Relación máxima permitida
  const relacionMaxima = 0.35;
  const cuotaMaxima = ingresosMensuales * relacionMaxima;

  // Interés mensual EXACTO usado en tu calculadora:
  // f = (c + 1.2) / 1200
  const r = (interesEntidadFinanciera + 1.2) / 1200;

  // Total de cuotas
  const n = plazoAnios * 12;

  // Factor de amortización (cuota capital + intereses)
  const factorAmortizacion = r / (1 - Math.pow(1 + r, -n));

  // Seguro de incendio mensual
  const incendioMensualFactor = 0.00035;

  // Función para obtener el tramo de IUSI según precio
  function tramoIUSI(precio) {
    if (precio <= 20000) return 0.002;
    if (precio <= 70000) return 0.006;
    return 0.009;
  }

  // Resuelve M y precio para un valor de u (IUSI)
  function resolverMonto(u) {
    const k_iusi = u / 12 / 1.12; // factor mensual de IUSI

    // Fórmula invertida exacta según tu calculadora:
    // cuotaTotal = M*factorAmortizacion + M*0.00035 + (M+enganche)*k_iusi
    const denom = factorAmortizacion + incendioMensualFactor + k_iusi;

    const M = (cuotaMaxima - valorEnganche * k_iusi) / denom;

    const precio = M + valorEnganche;

    return precio;
  }

  // Paso inicial: asumimos tramo más alto
  let u = 0.009;
  let precio = resolverMonto(u);

  // Ajustamos según tramo real
  let uReal = tramoIUSI(precio);
  if (uReal !== u) {
    u = uReal;
    precio = resolverMonto(u);
  }

  return +precio.toFixed(2);
}

// Exportar la función
module.exports = { calcularPrecioCasa };