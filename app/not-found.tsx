export default function NotFound() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '50vh',
      padding: '40px',
      textAlign: 'center'
    }}>
      <h1 style={{ fontSize: '48px', fontWeight: 'bold', marginBottom: '16px' }}>404</h1>
      <p style={{ fontSize: '18px', marginBottom: '24px' }}>Market not found</p>
      <a
        href="/"
        style={{
          padding: '10px 20px',
          background: '#2962ff',
          color: '#fff',
          textDecoration: 'none',
          borderRadius: '4px',
          fontWeight: '600'
        }}
      >
        Go to BTC Chart
      </a>
    </div>
  );
}
