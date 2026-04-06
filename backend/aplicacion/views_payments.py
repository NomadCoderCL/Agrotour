from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework import status
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from django.db import transaction
from django_ratelimit.decorators import ratelimit
from .models import Pedido, Venta, DetalleVenta, Producto
from config.stripe import StripeManager
from decimal import Decimal
import logging
import os

logger = logging.getLogger(__name__)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
@ratelimit(key='user', rate='5/m', block=True)
def create_payment_intent_view(request):
    """
    Crea un PaymentIntent para un Pedido (Order) completo.
    """
    pedido_id = request.data.get('pedido_id')
    if not pedido_id:
        return Response({'error': 'pedido_id es requerido.'}, status=400)

    try:
        pedido = Pedido.objects.prefetch_related('ventas').get(id=pedido_id, cliente=request.user)
        
        # Si ya fue pagado, no crear otro intent
        if pedido.estado_pago == 'pagado':
            return Response({'error': 'Este pedido ya ha sido pagado.'}, status=400)

        monto_total = pedido.monto_total

        # Metadatos para Stripe
        metadata = {
            'pedido_id': pedido.id,
            'cliente_id': request.user.id,
        }

        # Crear Intent
        intent = StripeManager.create_payment_intent(
            amount=monto_total,
            metadata=metadata
        )

        if not intent:
            return Response({'error': 'Error al comunicar con Stripe.'}, status=500)

        # Actualizar Pedido con datos de pago
        pedido.stripe_payment_intent_id = intent.id
        pedido.save()

        # Opcional: Propagar el ID de intento a las ventas hijas (sub-orders)
        for venta in pedido.ventas.all():
            venta.stripe_payment_intent_id = intent.id
            venta.save()

        return Response({
            'client_secret': intent.client_secret,
            'publishable_key': os.getenv('STRIPE_PUBLISHABLE_KEY', 'pk_test_placeholder')
        }, status=200)

    except Pedido.DoesNotExist:
        return Response({'error': 'Pedido no encontrado.'}, status=404)
    except Exception as e:
        logger.error(f"Error en create_payment_intent_view: {str(e)}")
        return Response({'error': str(e)}, status=500)

@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def stripe_webhook_view(request):
    """
    Webhook para recibir confirmaciones de Stripe de forma asíncrona.
    """
    payload = request.body
    sig_header = request.META.get('HTTP_STRIPE_SIGNATURE')

    event = StripeManager.verify_webhook_signature(payload, sig_header)
    if not event:
        return Response({'error': 'Firma inválida.'}, status=400)

    # Manejar el evento
    if event['type'] == 'payment_intent.succeeded':
        intent = event['data']['object']
        if not stripe_id:
            return Response({'error': 'No PaymentIntent ID in event.'}, status=400)
            
        logger.info(f"PaymentIntent exitoso recibido: {stripe_id}")
        
        try:
            with transaction.atomic():
                pedido = Pedido.objects.select_for_update().filter(stripe_payment_intent_id=stripe_id).first()
                if not pedido:
                    logger.error(f"Pedido no encontrado para stripe_id: {stripe_id}")
                    # Retornamos 200 para que Stripe no siga intentando si no existe el pedido en DB
                    return Response({'status': 'pedido_not_found'}, status=200)

                if pedido.estado_pago != 'pagado':
                    pedido.estado_pago = 'pagado'
                    pedido.save()
                    
                    # Actualizar las Ventas relacionadas (sub-orders)
                    from .tasks import notify_sale_confirmation
                    for venta in pedido.ventas.all():
                        if venta.estado_pago != 'pagado':
                            venta.estado_pago = 'pagado'
                            venta.save()
                            # Acciones post-pago:
                            # 1. Notificar al productor/cliente vía Push
                            notify_sale_confirmation.delay(venta.id)
                    
                    logger.info(f"Pedido {pedido.id} y sus Ventas marcadas como PAGADAS.")
                else:
                    logger.info(f"Pedido {pedido.id} ya estaba marcado como PAGADO. Ignorando.")
                    
        except Pedido.DoesNotExist:
            logger.error(f"Pedido no encontrado para stripe_id: {stripe_id}")
            return Response({'error': 'Pedido no encontrado.'}, status=404)
        except Exception as e:
            logger.error(f"Error procesando webhook: {str(e)}")
            return Response({'error': str(e)}, status=500)

    elif event['type'] == 'payment_intent.payment_failed':
        intent = event['data']['object']
        stripe_id = intent['id']
        logger.warning(f"Pago fallido: {stripe_id}")
        Pedido.objects.filter(stripe_payment_intent_id=stripe_id).update(estado_pago='fallido')
        Venta.objects.filter(stripe_payment_intent_id=stripe_id).update(estado_pago='fallido')

    return Response({'status': 'success'}, status=200)

import os # Required for os.getenv
