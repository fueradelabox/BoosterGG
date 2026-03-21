# Page snapshot

```yaml
- generic [ref=e5]:
  - generic [ref=e6]:
    - heading "Booster 2.0" [level=1] [ref=e7]
    - paragraph [ref=e8]: Transporta más, impacta menos
  - generic [ref=e9]:
    - heading "Iniciar Sesión" [level=2] [ref=e10]
    - generic [ref=e11]:
      - generic [ref=e12]:
        - generic [ref=e13]: Usuario
        - generic [ref=e14]:
          - generic:
            - img
          - textbox "Usuario" [ref=e15]:
            - /placeholder: admin, shipper, o carrier
      - generic [ref=e16]:
        - generic [ref=e17]: Contraseña
        - generic [ref=e18]:
          - generic:
            - img
          - textbox "Contraseña" [ref=e19]:
            - /placeholder: password123
      - button "Iniciar sesión" [ref=e21] [cursor=pointer]: Iniciar Sesión
    - generic [ref=e22]:
      - paragraph [ref=e23]:
        - text: ¿No tienes una cuenta?
        - link "Regístrate aquí" [ref=e24] [cursor=pointer]:
          - /url: "#/register"
      - paragraph [ref=e25]:
        - link "Volver al Inicio" [ref=e26] [cursor=pointer]:
          - /url: "#/"
```