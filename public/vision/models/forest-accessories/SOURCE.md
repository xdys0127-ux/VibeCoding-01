# 동물의 숲 착용 액세서리 인식 모델

TinyCLIP ViT-8M/16의 양자화된 이미지 인코더와 다섯 액세서리의 텍스트 임베딩을 사용합니다. 카메라 프레임은 브라우저에서 처리됩니다. 상반신이 화면 밖에 있으면 목 주변 액세서리 인식을 건너뜁니다.

- [원본 TinyCLIP](https://huggingface.co/wkcn/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M)
- [변환에 사용한 ONNX 모델과 토크나이저](https://huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/tree/9463a9c508a344c837ffefe9d724f3827bf2dc79)
- [원본 라이선스](https://github.com/microsoft/Cream/blob/main/TinyCLIP/LICENSE)

재생성 도구는 `scripts/prepare-forest-accessories.py`입니다. 별도 학습 없이 이미지와 착용·미착용 설명의 유사도 차이를 비교합니다.
