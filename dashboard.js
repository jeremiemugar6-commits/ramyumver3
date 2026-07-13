export async function renderDashboard() {
    document.getElementById('appContent').innerHTML = `
        <div class="grid-4">
            <div class="card"><p style="color:var(--text-secondary);">Total Products</p><h2 style="font-size:2rem;">--</h2></div>
            <div class="card"><p style="color:var(--text-secondary);">Pending Orders</p><h2 style="font-size:2rem;">--</h2></div>
            <div class="card"><p style="color:var(--text-secondary);">Active Users</p><h2 style="font-size:2rem;">--</h2></div>
            <div class="card"><p style="color:var(--text-secondary);">Low Stock Alerts</p><h2 style="font-size:2rem;">--</h2></div>
        </div>
        <div class="card"><p>Main Dashboard Charts (Coming in Phase 3)</p></div>
    `;
}