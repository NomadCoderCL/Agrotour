from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.conf import settings
import openai
from openai import OpenAI
import logging
import os

logger = logging.getLogger(__name__)

# System Prompt to give context to the AI
SYSTEM_PROMPT = """
Eres el asistente virtual de Agrotour, una plataforma líder en agroturismo y e-commerce de productos locales.
Tu objetivo es ayudar a los usuarios (clientes y productores) con dudas sobre la plataforma, productos y pedidos.
Sé amable, profesional y conciso. 
Si no sabes la respuesta a algo específico de un pedido, sugiere al usuario revisar su panel de 'Mis Pedidos'.
Si te preguntan por Agrotour, menciona que conectamos el campo con la ciudad de forma sostenible.
"""

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ai_chat(request):
    """
    Endpoint para chat con IA (OpenAI) con manejo robusto de errores y fallback.
    """
    message = request.data.get('message')
    if not message:
        return Response({'error': 'El mensaje es obligatorio.'}, status=status.HTTP_400_BAD_REQUEST)

    api_key = os.getenv('OPENAI_API_KEY')
    
    if not api_key:
        logger.warning("OPENAI_API_KEY no configurado. Usando Fallback.")
        return get_fallback_response(message)

    try:
        client = OpenAI(api_key=api_key)
        
        # Implementación con Chat Completion
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": message}
            ],
            max_tokens=500,
            temperature=0.7,
            timeout=10 # Timeout de 10 segundos para no bloquear al usuario
        )
        
        ai_response = response.choices[0].message.content
        return Response({'response': ai_response}, status=status.HTTP_200_OK)

    except openai.RateLimitError:
        logger.error("OpenAI Rate Limit excedido.")
        return get_fallback_response(message, "Lo siento, estoy recibiendo muchas consultas en este momento. Inténtalo de nuevo en unos minutos.")
    except openai.APITimeoutError:
        logger.error("OpenAI Timeout.")
        return get_fallback_response(message, "Lo siento, mi cerebro está un poco lento hoy. Dejame darte una respuesta de respaldo mientras me recupero.")
    except Exception as e:
        logger.error(f"Error inesperado en OpenAI Integration: {str(e)}")
        return get_fallback_response(message)

def get_fallback_response(user_message, custom_prefix=""):
    """
    Genera una respuesta inteligente de respaldo basada en palabras clave
    cuando la API de OpenAI no está disponible.
    """
    msg = user_message.lower()
    
    # Lógica simple de palabras clave para robustez básica
    if "hola" in msg or "buenos" in msg:
        resp = "¡Hola! Soy el asistente de Agrotour. Actualmente tengo problemas para conectar con mi IA principal, pero puedo ayudarte con info general."
    elif "producto" in msg or "comprar" in msg:
        resp = "Para ver productos, dirígete a la sección 'Explorar'. Allí podrás filtrar por categorías y productores locales."
    elif "pedido" in msg or "estado" in msg:
        resp = "Puedes revisar el estado de tus compras en tu Panel de Usuario, sección 'Mis Pedidos'."
    elif "pago" in msg or "stripe" in msg:
        resp = "Aceptamos pagos seguros vía Stripe (tarjetas de crédito/débito). Si tienes un problema con un pago, contacta a soporte@agrotour.cl."
    else:
        resp = "Entiendo que tienes una duda sobre Agrotour. En este momento mis servicios avanzados están en mantenimiento, pero puedes contactarnos directamente al +56 9 XXXX XXXX o revisar la sección de Ayuda."

    final_response = f"{custom_prefix} {resp}".strip()
    return Response({'response': final_response, 'fallback': True}, status=status.HTTP_200_OK)
