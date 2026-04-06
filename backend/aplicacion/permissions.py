from rest_framework import permissions

class IsProductor(permissions.BasePermission):
    """
    Permite acceso solo a usuarios con rol de productor.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.rol == 'productor')

class IsCliente(permissions.BasePermission):
    """
    Permite acceso solo a usuarios con rol de cliente.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.rol == 'cliente')

class IsProductorOwner(permissions.BasePermission):
    """
    Permite acceso solo si el usuario es el productor dueño del objeto.
    Se asume que el objeto tiene un atributo 'productor'.
    """
    def has_object_permission(self, request, view, obj):
        if not request.user.is_authenticated:
            return False
            
        # Si es superusuario o admin, permitir
        if request.user.rol in ['admin', 'superuser'] or request.user.is_superuser:
            return True
            
        # Verificar si el objeto tiene el campo productor y coincide
        if hasattr(obj, 'productor'):
            return obj.productor == request.user
            
        return False

class IsAdminOrReadOnly(permissions.BasePermission):
    """
    Lectura permitida para todos (autenticados), 
    escritura solo para administradores.
    """
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return bool(request.user and request.user.is_authenticated)
        return bool(request.user and (request.user.rol in ['admin', 'superuser'] or request.user.is_superuser))
