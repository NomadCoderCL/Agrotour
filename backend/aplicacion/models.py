from django.db import models
from django.contrib.auth.models import AbstractUser

# Modelo Usuario personalizado
class Usuario(AbstractUser):
    ROLES = (
        ('cliente', 'Cliente'),
        ('productor', 'Productor'),
        ('admin', 'Administrador'),
        ('superuser', 'Super Administrador'),
    )
    rol = models.CharField(max_length=10, choices=ROLES, default='cliente', db_index=True)
    direccion = models.CharField(max_length=255, blank=True, null=True)
    telefono = models.CharField(max_length=15, blank=True, null=True)
    bio = models.TextField(blank=True, null=True, help_text="Breve biografía del productor")
    whatsapp = models.CharField(max_length=15, blank=True, null=True, help_text="Número de WhatsApp para contacto directo")
    sitio_web = models.URLField(blank=True, null=True, help_text="URL de sitio web o red social principal")
    token_social = models.TextField(blank=True, null=True)  # Para guardar el token de redes sociales

    def __str__(self):
        return f"{self.username} ({self.get_rol_display()})"

# Modelo Categoría de Producto
class CategoriaProducto(models.Model):
    nombre = models.CharField(max_length=100, unique=True, db_index=True)
    descripcion = models.TextField(blank=True, null=True)
    productor = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        limit_choices_to={'rol': 'productor'}
    )

    def __str__(self):
        return self.nombre

class Producto(models.Model):
    METODO_VENTA_CHOICES = [
        ('unidad', 'Por Unidad'),
        ('kilo', 'Por Peso'),
    ]
    nombre = models.CharField(max_length=100, db_index=True)
    descripcion = models.TextField()
    precio = models.DecimalField(max_digits=10, decimal_places=2, db_index=True)
    cantidad = models.PositiveIntegerField()
    categoria = models.ForeignKey(CategoriaProducto, on_delete=models.SET_NULL, null=True, blank=True)
    productor = models.ForeignKey(Usuario, on_delete=models.CASCADE, limit_choices_to={'rol': 'productor'})
    metodo_venta = models.CharField(max_length=10, choices=METODO_VENTA_CHOICES, default='unidad')
    factor_carbono = models.ForeignKey('FactorCarbono', on_delete=models.SET_NULL, null=True, blank=True)

    def __str__(self):
        return self.nombre

    @property
    def stock(self):
        # Si es necesario, calcula el stock de una manera personalizada
        return self.cantidad


# Modelo Pedido (Order padre - Unifica pagos de múltiples productores)
class Pedido(models.Model):
    cliente = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name='pedidos_cliente',
        limit_choices_to={'rol': 'cliente'}
    )
    fecha_creacion = models.DateTimeField(auto_now_add=True, db_index=True)
    monto_total = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    
    ESTADO_PAGO_CHOICES = [
        ('pendiente', 'Pendiente'),
        ('pagado', 'Pagado'),
        ('fallido', 'Fallido'),
        ('reembolsado', 'Reembolsado'),
    ]
    estado_pago = models.CharField(max_length=20, choices=ESTADO_PAGO_CHOICES, default='pendiente', db_index=True)
    stripe_payment_intent_id = models.CharField(max_length=255, blank=True, null=True, db_index=True)
    
    # Cupones a nivel de pedido
    cupon_aplicado = models.ForeignKey('Cupon', on_delete=models.SET_NULL, null=True, blank=True)
    descuento_total = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)

    def __str__(self):
        return f"Pedido {self.id} - {self.cliente.username} - {self.estado_pago}"


# Modelo Venta (Sub-order por Productor)
class Venta(models.Model):
    pedido = models.ForeignKey(Pedido, on_delete=models.CASCADE, related_name='ventas', null=True, blank=True)
    cliente = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name='ventas_cliente',
        limit_choices_to={'rol': 'cliente'}
    )
    productor = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name='ventas_productor',
        limit_choices_to={'rol': 'productor'}
    )
    fecha_venta = models.DateTimeField(auto_now_add=True, db_index=True)
    monto_total = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    
    # ESTADO PAGADO (sincronizado con el Pedido padre)
    ESTADO_PAGO_CHOICES = [
        ('pendiente', 'Pendiente'),
        ('pagado', 'Pagado'),
        ('fallido', 'Fallido'),
        ('reembolsado', 'Reembolsado'),
    ]
    estado_pago = models.CharField(max_length=20, choices=ESTADO_PAGO_CHOICES, default='pendiente', db_index=True)
    
    # Comisiones y Liquidaciones
    monto_comision = models.DecimalField(max_digits=10, decimal_places=2, default=0.00, help_text="15% plataforma")
    monto_neto_productor = models.DecimalField(max_digits=10, decimal_places=2, default=0.00, help_text="85% productor")

    # Mantenemos para compatibilidad o si se requiere nivel Venta, pero idealmente vienen del Padre
    cupon_aplicado = models.ForeignKey('Cupon', on_delete=models.SET_NULL, null=True, blank=True)
    descuento_cupon = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    huella_carbono_total = models.DecimalField(max_digits=10, decimal_places=5, default=0.00000, help_text="Total kg CO2")

    def __str__(self):
        return f"Venta {self.id} (Prod. {self.productor.username}) - Pedido {self.pedido_id if self.pedido_id else 'N/A'}"

# Modelo Detalle de Venta
class DetalleVenta(models.Model):
    venta = models.ForeignKey(Venta, on_delete=models.CASCADE)
    producto = models.ForeignKey(Producto, on_delete=models.CASCADE)
    cantidad = models.PositiveIntegerField()
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"Detalle de Venta {self.venta.id}: {self.producto.nombre} ({self.cantidad})"

# Modelo Boleta
class Boleta(models.Model):
    venta = models.OneToOneField(Venta, on_delete=models.CASCADE, related_name='boleta')
    numero_boleta = models.CharField(max_length=50, unique=True, db_index=True)
    fecha_emision = models.DateTimeField(auto_now_add=True, db_index=True)
    monto_total = models.DecimalField(max_digits=10, decimal_places=2)
    impuestos = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    def __str__(self):
        return f"Boleta {self.numero_boleta} (Venta {self.venta.id})"

# Modelo Promoción
class Promocion(models.Model):
    productor = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        limit_choices_to={'rol': 'productor'}
    )
    titulo = models.CharField(max_length=100)
    descripcion = models.TextField()
    descuento = models.DecimalField(max_digits=5, decimal_places=2, help_text="Porcentaje de descuento")
    fecha_inicio = models.DateTimeField()
    fecha_fin = models.DateTimeField()

    def __str__(self):
        return f"Promoción: {self.titulo} ({self.descuento}%)"

# Modelo Feedback
class Feedback(models.Model):
    cliente = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name='feedback_cliente'
    )
    productor = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name='feedback_productor'
    )
    comentario = models.TextField()
    calificacion = models.PositiveIntegerField()
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Feedback de {self.cliente.username} a {self.productor.username}"

# Modelo Visita Guiada
class Visita(models.Model):
    productor = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name='visitas_productor')
    cliente = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name='visitas_cliente')
    fecha_visita = models.DateTimeField()
    estado = models.CharField(
        max_length=50,
        choices=[('pendiente', 'Pendiente'), ('confirmada', 'Confirmada'), ('cancelada', 'Cancelada')]
    )

    def __str__(self):
        return f"Visita de {self.cliente.username} a {self.productor.username}"

# Modelo Evento Turístico
class EventoTuristico(models.Model):
    productor = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name='eventos_productor',
        limit_choices_to={'rol': 'productor'}
    )
    titulo = models.CharField(max_length=100)
    descripcion = models.TextField()
    fecha_evento = models.DateTimeField()
    precio_entrada = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"Evento: {self.titulo} ({self.fecha_evento.date()})"

# Modelo Anuncio
class Anuncio(models.Model):
    productor = models.ForeignKey(Usuario, on_delete=models.CASCADE)
    titulo = models.CharField(max_length=100)
    descripcion = models.TextField()
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    activo = models.BooleanField(default=True)

    def __str__(self):
        return self.titulo

# Modelo Envío
class Envio(models.Model):
    venta = models.ForeignKey(Venta, on_delete=models.CASCADE)
    direccion_entrega = models.CharField(max_length=255)
    estado = models.CharField(max_length=50, choices=[('pendiente', 'Pendiente'), ('enviado', 'Enviado'), ('entregado', 'Entregado')])
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Envío de {self.venta.id} - {self.estado}"

# Modelo Notificación
class Notificacion(models.Model):
    usuario = models.ForeignKey(Usuario, on_delete=models.CASCADE)
    tipo = models.CharField(max_length=50)
    mensaje = models.TextField()
    leido = models.BooleanField(default=False)
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Notificación para {self.usuario.username}"
    
    # Modelo Ubicación
class Ubicacion(models.Model):
    productor = models.ForeignKey(Usuario, on_delete=models.CASCADE)
    latitud = models.FloatField()
    longitud = models.FloatField()
    direccion = models.CharField(max_length=255)

    def __str__(self):
        return f"Ubicación de {self.productor.username}"
    
# Modelo Actividad
class Actividad(models.Model):
    usuario = models.ForeignKey(Usuario, on_delete=models.CASCADE)
    tipo = models.CharField(max_length=50, choices=[('compra', 'Compra'), ('visita', 'Visita'), ('feedback', 'Feedback')])
    detalle = models.TextField()
    fecha = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Actividad {self.tipo} - {self.usuario.username}"

# Modelo Cupón para descuentos por código
class Cupon(models.Model):
    TIPO_CHOICES = [
        ('porcentaje', 'Porcentaje'),
        ('monto_fijo', 'Monto Fijo'),
    ]
    codigo = models.CharField(max_length=50, unique=True)
    tipo = models.CharField(max_length=15, choices=TIPO_CHOICES, default='porcentaje')
    valor = models.DecimalField(max_digits=10, decimal_places=2)
    fecha_inicio = models.DateTimeField()
    fecha_fin = models.DateTimeField()
    activo = models.BooleanField(default=True)
    limite_uso = models.PositiveIntegerField(default=1)
    conteo_uso = models.PositiveIntegerField(default=0)
    productor = models.ForeignKey(Usuario, on_delete=models.CASCADE, limit_choices_to={'rol': 'productor'}, null=True, blank=True)

    def __str__(self):
        return f"Cupón: {self.codigo} ({self.valor})"

    def es_valido(self):
        from django.utils import timezone
        ahora = timezone.now()
        return self.activo and self.fecha_inicio <= ahora <= self.fecha_fin and self.conteo_uso < self.limite_uso

# Modelo para factores de Huella de Carbono
class FactorCarbono(models.Model):
    categoria = models.CharField(max_length=100, unique=True) # e.g., "Frutas", "Transporte Local"
    co2_por_unidad = models.DecimalField(max_digits=10, decimal_places=5) # kg CO2
    unidad = models.CharField(max_length=20, default='kg') # kg, km, etc.

    def __str__(self):
        return f"{self.categoria}: {self.co2_por_unidad} CO2/{self.unidad}"

# Modelo para Tokens de Firebase (Push Notifications)
class FCMToken(models.Model):
    usuario = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name='fcm_tokens')
    token = models.CharField(max_length=500, unique=True)
    device_type = models.CharField(
        max_length=10,
        choices=[('iOS', 'iOS'), ('Android', 'Android')],
        default='Android'
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_used = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "FCM Token"
        verbose_name_plural = "FCM Tokens"
        unique_together = ('usuario', 'token')

    def __str__(self):
        return f"Token de {self.usuario.username} ({self.device_type})"

# Modelo para Blacklist de Tokens (Logout Seguro)
class TokenBlacklist(models.Model):
    token = models.TextField(unique=True)
    blacklisted_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()  # Fecha en que expira el token original

    def __str__(self):
        return f"Blacklist {self.token[:20]}..."

# -------------------------------------------------------------------
# SISTEMA DE SUSCRIPCIONES Y FEATURE GATING
# -------------------------------------------------------------------

class Plan(models.Model):
    TIERS = [
        ('basico', 'Básico'),
        ('pro', 'Pro'),
        ('ultimate', 'Ultimate')
    ]
    ROLES = [
        ('cliente', 'Cliente'),
        ('productor', 'Productor')
    ]
    tier = models.CharField(max_length=20, choices=TIERS, db_index=True)
    rol = models.CharField(max_length=20, choices=ROLES, db_index=True)
    nombre = models.CharField(max_length=100)
    descripcion = models.TextField(blank=True, null=True)
    precio_mensual = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    stripe_price_id = models.CharField(max_length=255, blank=True, null=True, help_text="ID del Price en Stripe Billing")
    features = models.JSONField(default=dict, help_text="Flags y límites JSON (ej: {'max_productos': 10, 'estadisticas_avanzadas': false})")

    class Meta:
        unique_together = ('tier', 'rol')

    def __str__(self):
        return f"{self.nombre} ({self.get_rol_display()})"


class Suscripcion(models.Model):
    ESTADOS = [
        ('activa', 'Activa'),
        ('cancelada', 'Cancelada'),
        ('expirada', 'Expirada'),
        ('pendiente', 'Pendiente de Pago')
    ]
    usuario = models.OneToOneField(Usuario, on_delete=models.CASCADE, related_name='suscripcion')
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT)
    estado = models.CharField(max_length=20, choices=ESTADOS, default='activa')
    fecha_inicio = models.DateTimeField(auto_now_add=True)
    fecha_renovacion = models.DateTimeField(null=True, blank=True)
    stripe_subscription_id = models.CharField(max_length=255, blank=True, null=True)

    def __str__(self):
        return f"Suscripción de {self.usuario.username} - {self.plan.nombre}"


class IntegracionTercero(models.Model):
    productor = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name='integraciones', limit_choices_to={'rol': 'productor'})
    nombre_app = models.CharField(max_length=150)
    api_key = models.CharField(max_length=64, unique=True, db_index=True, help_text="Token generado para autenticar peticiones de esta app")
    permisos = models.JSONField(default=list, help_text="Lista de permisos: ['read_ventas', 'write_productos', etc.]")
    activa = models.BooleanField(default=True)
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"Integración: {self.nombre_app} ({self.productor.username})"
